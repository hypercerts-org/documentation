const crypto = require('crypto');
const { encodeGitHubPath } = require('./external-docs');

/** GitHub REST API version used for deterministic source and commit requests. */
const GITHUB_API_VERSION = '2022-11-28';

/**
 * Serialize a value with stable object-key ordering so fingerprints do not depend on construction order.
 */
function stableStringify(value) {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }

  if (value && typeof value === 'object') {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(value[key])}`)
      .join(',')}}`;
  }

  return JSON.stringify(value);
}

/**
 * Compute a SHA-256 digest with the prefix used by generated fingerprint files.
 */
function sha256(value) {
  return `sha256:${crypto.createHash('sha256').update(value).digest('hex')}`;
}

/**
 * Build GitHub API headers with optional bearer authentication and an explicit response media type.
 */
function getGitHubHeaders(token, accept, userAgent) {
  const headers = {
    Accept: accept,
    'X-GitHub-Api-Version': GITHUB_API_VERSION,
    'User-Agent': userAgent,
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
}

/**
 * Split a validated external source repository into its GitHub owner and repository name.
 */
function getRepoParts(source) {
  const [owner, repoName] = source.repo.split('/');
  return { owner, repoName };
}

/**
 * Fetch a GitHub API resource and convert non-success responses into actionable source errors.
 */
async function fetchGitHubResponse(url, token, accept, userAgent) {
  const response = await fetch(url, {
    headers: getGitHubHeaders(token, accept, userAgent),
    cache: 'no-store',
  });
  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`${url} returned ${response.status} ${response.statusText || ''}. Check repo, ref, path, and DOCS_SOURCE_TOKEN. For local authenticated requests, run gh auth login. ${body}`.trim());
  }
  return response;
}

/**
 * Fetch the raw Markdown file registered by an external documentation source.
 */
async function fetchSourceMarkdown(source, token) {
  const { owner, repoName } = getRepoParts(source);
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/contents/${encodeGitHubPath(source.path)}?ref=${encodeURIComponent(source.ref)}`;
  const response = await fetchGitHubResponse(
    url,
    token,
    'application/vnd.github.raw+json',
    'hypercerts-docs-build',
  );
  const markdown = await response.text();
  if (markdown.trim() === '') {
    throw new Error(`External doc "${source.id}" at ${source.repo}@${source.ref}:${source.path} is empty. Add Markdown content or remove the source from docs-sources.yml.`);
  }
  return markdown;
}

/**
 * Read the latest source-file commit timestamp, returning null when commit metadata is unavailable.
 */
async function fetchSourceUpdatedAt(source, token) {
  const { owner, repoName } = getRepoParts(source);
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/commits?sha=${encodeURIComponent(source.ref)}&path=${encodeURIComponent(source.path)}&per_page=1`;

  try {
    const response = await fetchGitHubResponse(
      url,
      token,
      'application/vnd.github+json',
      'hypercerts-docs-build',
    );
    const commits = await response.json();
    return commits[0]?.commit?.committer?.date || commits[0]?.commit?.author?.date || null;
  } catch {
    return null;
  }
}

/** Read a published stable GitHub release, never a package.json development version. */
async function fetchLatestRelease(source, token) {
  const release = source.releaseTagPrefix
    ? await fetchLatestPrefixedRelease(source, token)
    : await fetchRepositoryLatestRelease(source, token);
  if (!release) return null;
  const tag = release.tag_name || '';
  let versionTag = tag;
  if (source.releaseTagPrefix) {
    versionTag = tag.startsWith(source.releaseTagPrefix) ? tag.slice(source.releaseTagPrefix.length) : '';
  }
  const version = /^v?((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/.exec(versionTag)?.[1];
  if (!version || release.draft || release.prerelease) {
    const expectedFormat = source.releaseTagPrefix
      ? `"${source.releaseTagPrefix}<major>.<minor>.<patch>"`
      : '"v<major>.<minor>.<patch>" or "<major>.<minor>.<patch>"';
    throw new Error(`Expected a stable semantic release tag for ${source.id} in the format ${expectedFormat}; received "${tag}". Check the tag, draft, and prerelease status.`);
  }
  return {
    version,
    tag: release.tag_name,
    url: `https://github.com/${source.repo}/releases/tag/${encodeURIComponent(release.tag_name)}`,
    publishedAt: release.published_at,
    ...(release.assets?.some(asset => asset.name === 'openapi.json' && asset.state === 'uploaded')
      ? { contractUrl: `https://github.com/${source.repo}/releases/download/${encodeURIComponent(tag)}/openapi.json` }
      : {}),
  };
}

async function fetchReleaseMetadata(url, source, token) {
  const response = await fetch(url, {
    headers: getGitHubHeaders(token, 'application/vnd.github+json', 'hypercerts-docs-build'),
    cache: 'no-store',
  });
  // No published release is a supported state. The Markdown fetch separately verifies repository access.
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Release metadata for ${source.id} returned ${response.status}. Refusing to label a failed lookup as unreleased. Set DOCS_SOURCE_TOKEN or run gh auth login locally.`);
  return response.json();
}

/** The repository's "latest" release, for repositories that release one package. */
function fetchRepositoryLatestRelease(source, token) {
  return fetchReleaseMetadata(`https://api.github.com/repos/${source.repo}/releases/latest`, source, token);
}

/**
 * The newest stable release tagged with the source's prefix. A repository that releases
 * several packages has one "latest" release for all of them, so it cannot be used.
 */
async function fetchLatestPrefixedRelease(source, token) {
  const releases = await fetchReleaseMetadata(`https://api.github.com/repos/${source.repo}/releases?per_page=100`, source, token);
  if (!releases || releases.length === 0) return null;
  const release = releases.find(item => !item.draft && !item.prerelease && (item.tag_name || '').startsWith(source.releaseTagPrefix));
  if (!release) throw new Error(`No stable release of ${source.id} is tagged "${source.releaseTagPrefix}<major>.<minor>.<patch>" among the latest ${releases.length} releases of ${source.repo}. Check releaseTagPrefix.`);
  return release;
}

/**
 * Map each stable release version of a source to its GitHub publication date (YYYY-MM-DD).
 * Versions with no GitHub release are left out, so their changelog headings show no date.
 */
async function fetchReleaseDates(source, token) {
  const releases = await fetchReleaseMetadata(`https://api.github.com/repos/${source.repo}/releases?per_page=100`, source, token);
  // Old tags still date changelog entries, but never select the current version badge.
  const prefixes = [source.releaseTagPrefix, source.legacyReleaseTagPrefix].filter(Boolean);
  const dates = {};
  for (const release of releases || []) {
    if (release.draft || release.prerelease || !release.published_at) continue;
    const tag = release.tag_name || '';
    let versionTag = tag;
    if (prefixes.length) {
      const prefix = prefixes.find(value => tag.startsWith(value));
      if (!prefix) continue;
      versionTag = tag.slice(prefix.length);
    }
    const version = /^v?(\d+\.\d+\.\d+)$/.exec(versionTag)?.[1];
    if (version && !dates[version]) dates[version] = release.published_at.slice(0, 10);
  }
  return dates;
}

/**
 * Fetch one immutable Markdown snapshot used by rendering, search, raw exports, and fingerprinting.
 */
async function collectSourceSnapshot(source, token = '') {
  const [markdown, updatedAt, release, releaseDates] = await Promise.all([
    fetchSourceMarkdown(source, token),
    fetchSourceUpdatedAt(source, token),
    source.trackRelease ? fetchLatestRelease(source, token) : undefined,
    source.trackRelease ? fetchReleaseDates(source, token) : undefined,
  ]);

  return {
    ...source,
    updatedAt,
    size: Buffer.byteLength(markdown),
    contentHash: sha256(markdown),
    markdown,
    ...(source.trackRelease ? { release, releaseDates } : {}),
  };
}

/**
 * Fetch all registered sources concurrently and preserve registry order in the returned snapshots.
 */
async function collectExternalDocSnapshots(sources, token = '') {
  return Promise.all(sources.map((source) => collectSourceSnapshot(source, token)));
}

/**
 * Select only source identity and content fields that are allowed to affect a fingerprint.
 */
function stableSnapshotSource(snapshot) {
  return {
    id: snapshot.id,
    title: snapshot.title,
    repo: snapshot.repo,
    ref: snapshot.ref,
    path: snapshot.path,
    contentHash: snapshot.contentHash,
    ...(snapshot.trackRelease ? { release: snapshot.release || null, releaseDates: snapshot.releaseDates || {} } : {}),
  };
}

/**
 * Build per-source and combined fingerprints from the exact Markdown snapshots used by the site build.
 */
function buildFingerprintDocument(snapshots, references = {}) {
  const outputSources = {};
  const stableSources = [];
  const sortedSnapshots = [...snapshots].sort((a, b) => a.id.localeCompare(b.id));

  for (const snapshot of sortedSnapshots) {
    const stableSource = stableSnapshotSource(snapshot);
    const fingerprint = sha256(stableStringify(stableSource));
    outputSources[snapshot.id] = {
      title: snapshot.title,
      repo: snapshot.repo,
      ref: snapshot.ref,
      path: snapshot.path,
      updatedAt: snapshot.updatedAt || undefined,
      size: snapshot.size,
      contentHash: snapshot.contentHash,
      fingerprint,
      ...(snapshot.trackRelease ? { release: snapshot.release || null } : {}),
    };
    stableSources.push({ ...stableSource, fingerprint });
  }

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    sources: outputSources,
    references,
    combinedFingerprint: sha256(stableStringify({ schemaVersion: 1, sources: stableSources, references })),
  };
}

module.exports = {
  buildFingerprintDocument,
  collectExternalDocSnapshots,
  collectSourceSnapshot,
  sha256,
  stableStringify,
};

const RELEASE_MARKER = /^{% (protocol-title|release-summary|release-cards|protocol-history|sdk-install|sdk-versions|api-versions|cgs-versions) \/%}$/gm;

function hasReleaseMarker(markdown) {
  return markdown.search(RELEASE_MARKER) !== -1;
}

function sdkChannel(sdk) {
  return Number(sdk.versions.latest.split('.')[0]) >= 3 ? 'latest' : 'beta';
}

/** Build a small shared catalog for navigation and rendered Markdown, without upstream bodies. */
function buildReleaseCatalog(protocol, components, snapshots, references = {}) {
  if (!Array.isArray(protocol) || protocol.length === 0) throw new Error('Protocol release history must not be empty.');
  const seen = new Set();
  for (const release of protocol) {
    if (!/^\d+\.\d+$/.test(release.version) || seen.has(release.version)) throw new Error('Invalid or duplicate protocol release line.');
    if (!release.sourceVersion.startsWith(`${release.version}.`)) throw new Error('Protocol source version must belong to its release line.');
    seen.add(release.version);
  }
  return {
    protocol,
    references,
    components: components.map(component => {
      if (component.id === 'sdk' && references.sdk) {
        const sdk = references.sdk;
        const version = sdk.versions[sdkChannel(sdk)];
        return { ...component, version, label: `v${version}`, aligned: false,
          releaseUrl: `https://www.npmjs.com/package/${sdk.package}/v/${version}`,
          publishedAt: null, changelogUrl: null };
      }
      const source = component.sourceId ? snapshots.find(item => item.id === component.sourceId) : null;
      if (component.sourceId && !source?.trackRelease) throw new Error(`Missing release-tracked source for ${component.id}.`);
      const release = source?.release || null;
      return {
        ...component,
        version: release?.version || null,
        label: release ? `v${release.version}` : (component.unreleasedLabel || 'Under development'),
        releaseUrl: release?.url || null,
        publishedAt: release?.publishedAt || null,
        changelogUrl: source ? `https://github.com/${source.repo}/blob/${source.ref}/${source.path}` : null,
        aligned: release ? release.version.split('.').slice(0, 2).join('.') === protocol[0].version : false,
      };
    }),
  };
}

function sourceLink(release) {
  return `https://github.com/hypercerts-org/hypercerts-lexicon/releases/tag/v${release.sourceVersion}`;
}

function renderReleaseFragment(kind, catalog) {
  if (!catalog?.protocol?.length || !catalog?.components) throw new Error('Missing release catalog. Run pnpm run generate:external-docs first.');
  const latest = catalog.protocol[0];
  if (kind === 'sdk-install') {
    const beta = sdkChannel(catalog.references.sdk) === 'beta';
    const note = beta ? 'Use `@hypercerts-org/sdk@beta` for applications built on AT Protocol. The `latest` tag still points to the previous Hypercerts SDK. ' : '';
    return `{% callout type="info" title="Install the Hypercerts SDK${beta ? ' beta' : ''}" %}
${note}The SDK uses ES modules and requires Node.js 24 or later.
{% /callout %}

\`\`\`bash
pnpm add @hypercerts-org/sdk${beta ? '@beta' : ''} @atproto/lex @hypercerts-org/lexicon
\`\`\``;
  }
  if (kind.endsWith('-versions')) {
    const id = kind.split('-')[0];
    const ref = catalog.references[id];
    const site = new URL('/', ref.artifact).href;
    const npm = (tag) => `[npm ${tag} ${ref.versions[tag]}](https://www.npmjs.com/package/${ref.package}/v/${ref.versions[tag]})`;
    if (id === 'sdk') {
      const tags = Object.keys(ref.versions).map(npm);
      const note = sdkChannel(ref) === 'beta'
        ? '\n\nUse `@beta` for AT Protocol. Installing without a tag selects the [deprecated Hypercerts SDK](https://github.com/hypercerts-org/hypercerts-sdk).'
        : '';
      return [`[SDK reference ${ref.version}](${site})`, ...tags].join(' · ') + note;
    }
    const name = id === 'api' ? 'API' : 'CGS';
    const contract = ref.version ? ` ${ref.version}` : '';
    const bindings = ref.bindings ? ` (bindings ${ref.bindings})` : '';
    return `[${name} contract${contract}](${ref.artifact})${bindings} · ${npm('latest')}`;
  }
  if (kind === 'protocol-title') {
    return `# Hypercerts Protocol ${latest.version}`;
  }
  if (kind === 'release-summary') {
    return `The current protocol release line is **${latest.version}** (Lexicons ${latest.sourceVersion}, ${latest.date}). ${latest.cardSummary || latest.summary} Read [what changed and why](/releases/protocol) or the [Lexicon changelog](/releases/lexicon) for every technical change. Other components have their own versions below.`;
  }
  if (kind === 'release-cards') {
    const cards = catalog.components.map(component => `{% card-link title="${component.title}" href="${component.path}" badge="${component.label}" %}\n${component.description}\n{% /card-link %}`);
    return `{% card-grid %}\n${cards.join('\n')}\n{% /card-grid %}`;
  }
  if (kind === 'protocol-history') {
    return catalog.protocol.map(release => `## ${release.version}: ${release.title}\n\n${release.date} · Based on [Lexicons ${release.sourceVersion}](${sourceLink(release)})\n\n${release.summary}\n\n${release.changes.map(change => `- ${change}`).join('\n')}\n\n**For existing integrations:** ${release.compatibility}${release.blogUrl ? `\n\n[Read the release article](${release.blogUrl})` : ''}`).join('\n\n');
  }
  throw new Error(`Unknown release fragment: ${kind}`);
}

/** Expand local build-time markers before rendering, indexing, and raw Markdown export. */
function expandReleaseMarkdown(markdown, catalog) {
  return markdown.replace(RELEASE_MARKER, (_, kind) => renderReleaseFragment(kind, catalog));
}

module.exports = { buildReleaseCatalog, expandReleaseMarkdown, hasReleaseMarker, renderReleaseFragment };

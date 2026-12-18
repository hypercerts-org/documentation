const { readFileSync } = require('node:fs');
const yaml = require('js-yaml');
const { REGISTRY_PATH } = require('./external-docs');
const { sha256, stableStringify } = require('./external-docs-snapshot');

function loadReferences() {
  const { references } = yaml.load(readFileSync(REGISTRY_PATH, 'utf8'));
  for (const [id, source] of Object.entries(references)) {
    const host = id === 'sdk' ? 'sdk' : `endpoints.${id}`;
    const file = id === 'sdk' ? 'reference.json' : 'openapi.json';
    if (!/^[a-z][a-z0-9-]*$/.test(id) ||
        source.artifact !== `https://${host}.hypercerts.dev/${file}` ||
        !/^@hypercerts-org\/[a-z0-9-]+$/.test(source.package) ||
        !Array.isArray(source.tags) || !source.tags.includes('latest') ||
        source.tags.some(tag => !['latest', 'beta'].includes(tag))) {
      throw new Error(`Invalid reference source: ${id}`);
    }
  }
  return references;
}

function version(value, label) {
  if (typeof value !== 'string' || !/^\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?$/.test(value)) {
    throw new Error(`Invalid or missing version for ${label}`);
  }
  return value;
}

// These public requests must never inherit the GitHub source token.
async function request(url, allowMissing = false) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000), cache: 'no-store', redirect: 'error' });
  if (allowMissing && response.status === 404) return null;
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response;
}

async function readArtifact(id, url) {
  const response = await request(url, id === 'sdk');
  if (!response) {
    // The initial manual SDK deployment predates reference.json.
    const html = await (await request(new URL('/', url))).text();
    const initial = html.match(/<title>SDK reference · ([^<]+)<\/title>/)?.[1];
    if (initial !== '3.0.0-beta.0') throw new Error(`Missing ${url}`);
    return { version: initial, contentHash: sha256(html) };
  }
  const data = await response.json();
  if (id === 'sdk') {
    if (!/^[a-f0-9]{64}$/.test(data.sha256)) throw new Error(`Invalid digest in ${url}`);
    return { version: version(data.version, url), contentHash: `sha256:${data.sha256}` };
  }
  if (!data.openapi || !Object.keys(data.paths || {}).length) throw new Error(`Empty contract: ${url}`);
  const bindings = data['x-hypercerts-bindings-version'];
  return {
    version: data.info.version === 'manifest-snapshot' ? null : version(data.info.version, url),
    bindings: bindings === undefined ? null : version(bindings, url),
    contentHash: sha256(stableStringify(data)),
  };
}

async function collectReferences(sources = loadReferences()) {
  const entries = await Promise.all(Object.entries(sources).map(async ([id, source]) => {
    const registry = `https://registry.npmjs.org/-/package/${source.package.replaceAll('/', '%2f')}/dist-tags`;
    const [tags, artifact] = await Promise.all([
      request(registry).then(response => response.json()),
      readArtifact(id, source.artifact),
    ]);
    const versions = {};
    for (const tag of source.tags) {
      if (tag === 'beta' && !Object.hasOwn(tags, tag) && parseInt(tags.latest, 10) >= 3) continue;
      versions[tag] = version(tags[tag], `${source.package}@${tag}`);
    }
    return [id, { ...source, versions, ...artifact }];
  }));
  return Object.fromEntries(entries);
}

module.exports = { collectReferences, loadReferences };

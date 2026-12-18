const assert = require('node:assert/strict');
const test = require('node:test');
const { buildReleaseCatalog, expandReleaseMarkdown } = require('../lib/releases');
const { resolvePageDocument } = require('../lib/external-doc-page');
const { compileExternalDocPage } = require('../lib/external-docs-loader');
const history = require('../lib/protocol-releases.json');
const components = require('../lib/release-components.json');

function sources() {
  return components.filter(component => component.sourceId).map(component => ({
    id: component.sourceId,
    repo: `hypercerts-org/${component.id}`,
    ref: 'main',
    path: component.id === 'api' ? 'happyview-modules/CHANGELOG.md' : 'CHANGELOG.md',
    trackRelease: true,
    ...(component.id === 'api' ? { releaseTagPrefix: '@hypercerts-org/happyview-modules@' } : {}),
    release: component.id === 'relay' ? null : {
      version: component.id === 'lexicons' ? '2.1.0' : component.id === 'api' ? '0.1.0' : '0.6.0',
      url: component.id === 'api'
        ? 'https://github.com/hypercerts-org/api/releases/tag/%40hypercerts-org%2Fhypercerts-api%400.1.0'
        : 'https://github.com/hypercerts-org/example/releases/tag/v0.6.0',
      publishedAt: component.id === 'api' ? '2026-10-06T16:12:16Z' : '2026-09-01T00:00:00Z',
    },
  }));
}

test('component versions are independent of the protocol line and missing releases are explicit', () => {
  const catalog = buildReleaseCatalog(history, components, sources());
  assert.equal(catalog.protocol[0].version, '2.1');
  const byId = Object.fromEntries(catalog.components.map(component => [component.id, component]));
  assert.equal(byId.lexicons.label, 'v2.1.0');
  assert.equal(byId.lexicons.aligned, true);
  assert.equal(byId.cgs.label, 'v0.6.0');
  assert.equal(byId.cgs.aligned, false);
  assert.equal(byId.api.version, '0.1.0');
  assert.equal(byId.api.label, 'v0.1.0');
  assert.equal(byId.api.releaseUrl, 'https://github.com/hypercerts-org/api/releases/tag/%40hypercerts-org%2Fhypercerts-api%400.1.0');
  assert.equal(byId.api.changelogUrl, 'https://github.com/hypercerts-org/api/blob/main/happyview-modules/CHANGELOG.md');
  assert.equal(byId.sdk.version, null);
  assert.equal(byId.sdk.label, 'Beta');
  for (const id of ['entryway', 'relay']) {
    assert.equal(byId[id].version, null);
    assert.equal(byId[id].label, 'Under development');
  }
  assert(byId.relay.changelogUrl);
  assert.equal(byId.sdk.changelogUrl, null);
});

test('registered component changelogs must be available and release-tracked', () => {
  assert.throws(() => buildReleaseCatalog(history, components, []), /Missing release-tracked source/);
  assert.throws(() => buildReleaseCatalog(history, components, sources().map(source => ({ ...source, trackRelease: false }))), /Missing release-tracked source/);
});

test('history keeps protocol lines distinct from component patch releases', () => {
  assert.deepEqual(history.map(release => release.version), ['2.1', '2.0', '1.6', '1.5', '1.4', '1.3', '1.2', '1.1', '1.0']);
  assert.equal(history[0].sourceVersion, '2.1.0');
  assert.equal(history[0].date, '2026-11-17');
  assert.throws(() => buildReleaseCatalog([...history, history[0]], components, sources()), /duplicate/);
  assert.throws(() => buildReleaseCatalog([{ ...history[0], sourceVersion: '1.3.1' }], components, sources()), /source version/);
});

test('release markers expand for page rendering, search, and raw Markdown through the shared resolver', () => {
  const catalog = buildReleaseCatalog(history, components, sources());
  const markdown = '{% protocol-title /%}\n\n{% release-summary /%}\n\n{% release-cards /%}\n\n{% protocol-history /%}\n';
  const result = resolvePageDocument({}, markdown, { releases: catalog }).markdown;
  assert.doesNotMatch(result, /{% (?:release-|protocol-)/);
  assert.match(result, /Hypercerts Protocol 2\.1/);
  assert.match(result, /badge="v2\.1\.0"/);
  assert.doesNotMatch(result, /title="Hypercerts Protocol" href="\/releases\/protocol"/);
  assert.match(result, /current protocol release line is \*\*2\.1\*\*/);
  assert.match(result, /\[what changed and why\]\(\/releases\/protocol\)/);
  assert(result.includes(history[0].cardSummary));
  assert.match(result, /badge="v0\.6\.0"/);
  assert.match(result, /badge="Under development"/);
  assert.match(result, /## 1\.0: First stable/);
  assert.doesNotMatch(result, /Read the release article/);
  assert.equal(expandReleaseMarkdown('# Ordinary page'), '# Ordinary page');
  assert.throws(() => expandReleaseMarkdown(markdown), /Missing release catalog/);
  const summary = expandReleaseMarkdown('{% release-summary /%}', catalog);
  assert.doesNotMatch(summary, /Read the protocol changelog|Lexicons 1\.4\.0 release/);
  assert.doesNotMatch(summary, /Introduces org\.hypercerts\.entity\.feature/);
  const fullHistory = expandReleaseMarkdown('{% protocol-history /%}', catalog);
  assert.match(fullHistory, /## 2\.0: Schemas for the modern AT Protocol client/);
  assert.match(fullHistory, /Based on \[Lexicons 2\.0\.0\]/);
  assert(fullHistory.includes('https://github.com/hypercerts-org/hypercerts-lexicon/pull/270'));
  assert.match(fullHistory, /## 1\.6: Clearer funding receipts/);
  assert.match(fullHistory, /Based on \[Lexicons 1\.6\.0\]/);
  for (const number of [263, 266, 267, 268]) {
    assert(fullHistory.includes(`https://github.com/hypercerts-org/hypercerts-lexicon/pull/${number}`));
  }
  assert.match(fullHistory, /## 1\.5: Richer organization profiles/);
  assert.match(fullHistory, /Based on \[Lexicons 1\.5\.0\]/);
  assert.match(fullHistory, /Based on \[Lexicons 1\.4\.0\]/);
});

test('a later component patch updates badges without rewriting protocol history', () => {
  const before = buildReleaseCatalog(history, components, sources());
  const updated = sources();
  updated[0].release.version = '2.1.35';
  const after = buildReleaseCatalog(history, components, updated);
  assert.equal(expandReleaseMarkdown('{% protocol-history /%}', before), expandReleaseMarkdown('{% protocol-history /%}', after));
  assert.notEqual(expandReleaseMarkdown('{% release-cards /%}', before), expandReleaseMarkdown('{% release-cards /%}', after));
});

test('upstream changelog bodies are not expanded as local release instructions', () => {
  const content = { sources: { example: { id: 'example', repo: 'hypercerts-org/example', ref: 'main', path: 'CHANGELOG.md', markdown: '# Upstream\n{% release-summary /%}' } } };
  const output = compileExternalDocPage({ externalDoc: 'example' }, '---\nexternalDoc: example\n---\n', content, 'example.md');
  assert.match(output, /{% release-summary \/%}/);
});

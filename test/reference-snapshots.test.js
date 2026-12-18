const assert = require('node:assert/strict');
const test = require('node:test');
const { collectReferences, loadReferences } = require('../lib/reference-snapshots');
const { buildFingerprintDocument } = require('../lib/external-docs-snapshot');
const { buildReleaseCatalog, expandReleaseMarkdown } = require('../lib/releases');

test('a change to a hosted contract or npm tag alone refreshes the site', async t => {
  const { api } = loadReferences();
  const tags = { latest: '1.0.0' };
  const spec = { openapi: '3.1.0', paths: { '/query': {} }, info: { version: '2.0.0' } };
  t.mock.method(global, 'fetch', async (url, options) => {
    assert.equal(options.headers?.Authorization, undefined);
    return Response.json(url === api.artifact ? spec : tags);
  });
  const fingerprint = async () => buildFingerprintDocument([], await collectReferences({ api })).combinedFingerprint;
  const first = await fingerprint();
  tags.next = '2.0.0';
  assert.equal(await fingerprint(), first);
  tags.latest = '1.0.1';
  const second = await fingerprint();
  assert.notEqual(second, first);
  spec.paths['/another'] = {};
  assert.notEqual(await fingerprint(), second);
  tags.latest = 'not-a-version';
  await assert.rejects(fingerprint, /Invalid or missing version/);
});

test('SDK installation follows the AT Protocol package even while the reference lags', () => {
  const sdk = { ...loadReferences().sdk, versions: { latest: '2.9.1', beta: '3.0.0-beta.1' }, version: '3.0.0-beta.0' };
  const render = () => {
    const catalog = buildReleaseCatalog([{ version: '2.1', sourceVersion: '2.1.0' }], [{ id: 'sdk' }], [], { sdk });
    return expandReleaseMarkdown('{% sdk-install /%}\n{% sdk-versions /%}', catalog);
  };
  const beta = render();
  assert.match(beta, /Install the Hypercerts SDK beta/);
  assert.match(beta, /pnpm add @hypercerts-org\/sdk@beta /);
  assert.match(beta, /SDK reference 3.0.0-beta.0/);
  assert.match(beta, /npm beta 3.0.0-beta.1/);
  sdk.versions.latest = '3.0.0';
  const stable = render();
  assert.match(stable, /pnpm add @hypercerts-org\/sdk /);
  assert.doesNotMatch(stable, /deprecated|Install the Hypercerts SDK beta/);
});

test('failed or malformed lookups cannot appear as unpublished versions', async t => {
  const { sdk } = loadReferences();
  const request = t.mock.method(global, 'fetch', async () => new Response(null, { status: 503 }));
  await assert.rejects(collectReferences({ sdk }), /503/);
  request.mock.mockImplementation(async () => Response.json({ latest: '2.9.1', beta: '3.0.0-beta.0' }));
  await assert.rejects(collectReferences({ sdk }), /Invalid digest/);
});

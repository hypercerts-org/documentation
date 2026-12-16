const assert = require('node:assert/strict');
const test = require('node:test');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const config = require('../vercel.json');
const noindexPages = require('../lib/noindex-pages.json');
const { sitemapPages } = require('../lib/generate-sitemap');

const PAGES_DIR = join(__dirname, '..', 'pages');

// '/guide' and '/raw/guide.md' both resolve to pages/guide/index.md.
function pageExists(urlPath) {
  const route = urlPath.replace(/^\/raw\//, '/').replace(/\.md$/, '').replace(/\/$/, '');
  if (route === '') return existsSync(join(PAGES_DIR, 'index.md'));
  return existsSync(join(PAGES_DIR, `${route}.md`)) || existsSync(join(PAGES_DIR, route, 'index.md'));
}

const isStatic = (path) => path.startsWith('/') && !path.includes(':');

test('the Vercel project host redirects to docs.hypercerts.org before any other rule', () => {
  const [first] = config.redirects;
  // '/:path(.*)' also matches '/', which '/:path*' does not on Vercel.
  assert.equal(first.source, '/:path(.*)');
  assert.equal(first.destination, 'https://docs.hypercerts.org/:path');
  assert.equal(first.permanent, true);
  assert.equal(first.has.length, 1);
  assert.equal(first.has[0].type, 'host');

  const host = new RegExp(`^${first.has[0].value}$`);
  assert.ok(host.test('hypercerts-v02-documentation.vercel.app'));
  for (const other of [
    'docs.hypercerts.org',
    'hypercerts-v02-documentation-git-main-hypercerts-foundation.vercel.app',
    'hypercerts-v02-documentation-abc123def-hypercerts-foundation.vercel.app',
    'hypercerts-v02-documentationxvercelxapp',
  ]) {
    assert.equal(host.test(other), false, other);
  }
});

test('every redirect within the site lands on an existing page', () => {
  for (const { source, destination } of config.redirects) {
    if (isStatic(destination)) assert.ok(pageExists(destination), `${source} -> ${destination}`);
  }
});

test('no redirect hides an existing page', () => {
  for (const { source, has } of config.redirects) {
    if (!has && isStatic(source)) assert.equal(pageExists(source), false, source);
  }
});

test('redirect sources are unique', () => {
  const sources = config.redirects.filter((r) => !r.has).map((r) => r.source);
  assert.equal(new Set(sources).size, sources.length);
});

test('raw Markdown copies are not indexed', () => {
  const raw = config.headers.find((h) => h.source === '/raw/:path*');
  assert.ok(raw, 'header rule for /raw/:path*');
  assert.deepEqual(raw.headers, [{ key: 'X-Robots-Tag', value: 'noindex' }]);
});

test('noindex pages exist and are left out of the sitemap', () => {
  const pages = sitemapPages();
  assert.ok(pages.includes('/guide'));
  for (const page of noindexPages) {
    assert.ok(pageExists(page), page);
    assert.equal(pages.includes(page), false, page);
  }
});

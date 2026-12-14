const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const {
  DEFAULT_ALLOWED_SOURCE_ORGS,
  getAllowedSourceOrgs,
  loadExternalDocSources,
  loadExternalDocsContent,
  parseMarkdownFrontmatter,
  resolveExternalDocSnapshot,
  resolvePageDocument,
} = require('../lib/external-docs');
const { compileExternalDocPage } = require('../lib/external-docs-loader');

function withTempFile(name, contents, run) {
  const directory = mkdtempSync(join(tmpdir(), 'external-docs-test-'));
  const path = join(directory, name);
  writeFileSync(path, contents);

  try {
    return run(path);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function loadRegistry(contents, env = {}) {
  return withTempFile('docs-sources.yml', contents, (path) => loadExternalDocSources(path, env));
}

const registry = `sources:
  - id: epds
    title: ePDS
    repo: hypercerts-org/ePDS
    ref: main
    path: docs/tutorial.md
`;

const snapshot = {
  id: 'epds',
  title: 'ePDS',
  repo: 'hypercerts-org/ePDS',
  ref: 'main',
  path: 'docs/tutorial.md',
  markdown: '# Canonical ePDS docs',
};
const content = { sources: { epds: snapshot } };

test('uses default source organizations when the environment override is absent or blank', () => {
  assert.deepEqual(getAllowedSourceOrgs({}), DEFAULT_ALLOWED_SOURCE_ORGS);
  assert.deepEqual(getAllowedSourceOrgs({ DOCS_ALLOWED_SOURCE_ORGS: '  ' }), DEFAULT_ALLOWED_SOURCE_ORGS);
});

test('normalizes and deduplicates configured source organizations', () => {
  assert.deepEqual(
    getAllowedSourceOrgs({ DOCS_ALLOWED_SOURCE_ORGS: ' Example-Org,HYPERCERTS-ORG,example-org ' }),
    ['example-org', 'hypercerts-org'],
  );
  assert.throws(
    () => getAllowedSourceOrgs({ DOCS_ALLOWED_SOURCE_ORGS: 'valid owner,other' }),
    /comma-separated list/,
  );
});

test('loads the single-file source schema', () => {
  assert.deepEqual(loadRegistry(registry), [{
    id: 'epds',
    title: 'ePDS',
    repo: 'hypercerts-org/ePDS',
    ref: 'main',
    path: 'docs/tutorial.md',
  }]);
});

for (const extension of ['md', 'mdoc', 'mdx']) {
  test(`accepts .${extension} source files`, () => {
    const [source] = loadRegistry(`sources:
  - id: docs
    title: Docs
    repo: hypercerts-org/docs
    ref: main
    path: guide.${extension}
`);
    assert.equal(source.path, `guide.${extension}`);
  });
}

test('rejects legacy URL and directory source fields', () => {
  for (const field of ['rawUrl', 'sourceUrl', 'docsPath', 'entrypoint', 'fingerprintMode']) {
    assert.throws(() => loadRegistry(`sources:
  - id: docs
    title: Docs
    repo: hypercerts-org/docs
    ref: main
    path: guide.md
    ${field}: legacy
`), new RegExp(`unsupported field.*${field}`));
  }
});

test('validates registry shape, source identity, repository, ref, path, and duplicates', () => {
  const invalidRegistries = [
    '{}',
    'sources: {}',
    'sources:\n  - id: Bad_ID\n    title: Bad\n    repo: hypercerts-org/docs\n    ref: main\n    path: guide.md',
    'sources:\n  - id: docs\n    repo: hypercerts-org/docs\n    ref: main\n    path: guide.md',
    'sources:\n  - id: docs\n    title: Docs\n    repo: invalid\n    ref: main\n    path: guide.md',
    'sources:\n  - id: docs\n    title: Docs\n    repo: unapproved/docs\n    ref: main\n    path: guide.md',
    'sources:\n  - id: docs\n    title: Docs\n    repo: hypercerts-org/docs\n    ref: ""\n    path: guide.md',
    'sources:\n  - id: docs\n    title: Docs\n    repo: hypercerts-org/docs\n    ref: main\n    path: guide.txt',
    'sources:\n  - id: docs\n    title: Docs\n    repo: hypercerts-org/docs\n    ref: main\n    path: ../guide.md',
    'sources:\n  - id: docs\n    title: Docs\n    repo: hypercerts-org/docs\n    ref: main\n    path: /guide.md',
    'sources:\n  - id: docs\n    title: Docs\n    repo: hypercerts-org/docs\n    ref: main\n    path: docs//guide.md',
    'sources:\n  - id: docs\n    title: Docs\n    repo: hypercerts-org/docs\n    ref: main\n    path: guide.md\n    releaseTagPrefix: "@org/package@"',
    "sources:\n  - id: docs\n    title: Docs\n    repo: hypercerts-org/docs\n    ref: main\n    path: 'docs\\\\guide.md'",
    'sources:\n  - id: docs\n    title: One\n    repo: hypercerts-org/docs\n    ref: main\n    path: one.md\n  - id: docs\n    title: Two\n    repo: hypercerts-org/docs\n    ref: main\n    path: two.md',
  ];

  for (const value of invalidRegistries) {
    assert.throws(() => loadRegistry(value), /Invalid docs-sources.yml/);
  }
});

test('parses absent, LF, and CRLF frontmatter', () => {
  assert.deepEqual(parseMarkdownFrontmatter('# Heading'), {});
  assert.deepEqual(
    parseMarkdownFrontmatter('---\ntitle: Example\nexternalDoc: epds\n---\n'),
    { title: 'Example', externalDoc: 'epds' },
  );
  assert.deepEqual(
    parseMarkdownFrontmatter('---\r\ntitle: Example\r\nexternalDoc: epds\r\n---\r\n'),
    { title: 'Example', externalDoc: 'epds' },
  );
});

test('includes the file label in malformed frontmatter errors', () => {
  assert.throws(
    () => parseMarkdownFrontmatter('---\ntitle: [broken\n---\n', 'pages/broken.md'),
    /Invalid frontmatter in pages\/broken.md/,
  );
});

test('loads generated external content and reports missing or malformed files', () => {
  withTempFile('content.json', JSON.stringify(content), (path) => {
    assert.equal(loadExternalDocsContent(path).sources.epds.markdown, '# Canonical ePDS docs');
  });
  for (const malformed of ['{broken', '{}', '{"sources":[]}']) {
    withTempFile('content.json', malformed, (path) => {
      assert.throws(() => loadExternalDocsContent(path), /Run pnpm run generate:external-docs first/);
    });
  }
  assert.throws(
    () => loadExternalDocsContent(join(tmpdir(), 'missing-external-docs-content.json')),
    /Run pnpm run generate:external-docs first/,
  );
});

test('resolves externalDoc through the generated build snapshot', () => {
  assert.equal(resolveExternalDocSnapshot('epds', content), snapshot);
  assert.throws(() => resolveExternalDocSnapshot('missing', content), /Unknown externalDoc "missing"/);
  assert.throws(() => resolveExternalDocSnapshot(42, content), /externalDoc must be a lowercase registry id/);
  assert.throws(
    () => resolveExternalDocSnapshot('epds', { sources: { epds: { markdown: '  ' } } }),
    /has no generated Markdown/,
  );
});

test('uses external Markdown for a frontmatter-only external page', () => {
  const localMarkdown = '---\ntitle: ePDS\nexternalDoc: epds\n---\n';
  assert.deepEqual(
    resolvePageDocument({ title: 'ePDS', externalDoc: 'epds' }, localMarkdown, content, 'pages/epds.md'),
    { markdown: '# Canonical ePDS docs', externalDoc: snapshot },
  );
});

test('configures the Lexicon changelog as the releases page external source', () => {
  const source = loadExternalDocSources().find(({ id }) => id === 'hypercerts-lexicon-changelog');
  assert.deepEqual(source, {
    id: 'hypercerts-lexicon-changelog',
    title: 'Hypercerts Lexicon changelog',
    repo: 'hypercerts-org/hypercerts-lexicon',
    ref: 'main',
    path: 'CHANGELOG.md',
    trackRelease: true,
  });

  const pagePath = join(__dirname, '..', 'pages', 'releases', 'lexicon.md');
  const page = readFileSync(pagePath, 'utf8');
  assert.deepEqual(parseMarkdownFrontmatter(page), {
    title: 'Hypercerts Lexicon releases',
    description: 'Release history for the Hypercerts Lexicon schemas and TypeScript package.',
    externalDoc: 'hypercerts-lexicon-changelog',
    repositoryLink: true,
  });
});

test('configures API releases from the package changelog and scoped tag', () => {
  const source = loadExternalDocSources().find(({ id }) => id === 'api-changelog');
  assert.deepEqual(source, {
    id: 'api-changelog',
    title: 'Hypercerts API changelog',
    repo: 'hypercerts-org/api',
    ref: 'main',
    path: 'happyview-modules/CHANGELOG.md',
    trackRelease: true,
    releaseTagPrefix: '@hypercerts-org/happyview-modules@',
  });

  const pagePath = join(__dirname, '..', 'pages', 'releases', 'api.md');
  const page = readFileSync(pagePath, 'utf8');
  assert.deepEqual(parseMarkdownFrontmatter(page), {
    title: 'Hypercerts API Releases',
    description: 'Release history imported from the Hypercerts API repository.',
    externalDoc: 'api-changelog',
    repositoryLink: true,
  });
});

test('configures the API types package releases from its own changelog and scoped tag', () => {
  const source = loadExternalDocSources().find(({ id }) => id === 'api-types-changelog');
  assert.deepEqual(source, {
    id: 'api-types-changelog',
    title: 'Hypercerts API types changelog',
    repo: 'hypercerts-org/api',
    ref: 'main',
    path: 'packages/api/CHANGELOG.md',
    trackRelease: true,
    releaseTagPrefix: '@hypercerts-org/api@',
  });

  const page = readFileSync(join(__dirname, '..', 'pages', 'releases', 'api-types.md'), 'utf8');
  assert.equal(parseMarkdownFrontmatter(page).externalDoc, 'api-types-changelog');
});

test('configures CGS service and types package releases from separate tags', () => {
  const sources = loadExternalDocSources();
  assert.equal(sources.find(({ id }) => id === 'cgs-changelog').releaseTagPrefix, 'group-service@');
  assert.deepEqual(sources.find(({ id }) => id === 'cgs-types-changelog'), {
    id: 'cgs-types-changelog',
    title: 'Certified Group Service types changelog',
    repo: 'hypercerts-org/certified-group-service',
    ref: 'main',
    path: 'packages/certified-group-service/CHANGELOG.md',
    trackRelease: true,
    releaseTagPrefix: '@hypercerts-org/certified-group-service@',
  });

  const page = readFileSync(join(__dirname, '..', 'pages', 'releases', 'cgs-types.md'), 'utf8');
  assert.equal(parseMarkdownFrontmatter(page).externalDoc, 'cgs-types-changelog');
});

test('release page links to its source repository in rendering and raw Markdown', () => {
  const localMarkdown = '---\nexternalDoc: epds\nrepositoryLink: true\n---\n';
  const frontmatter = parseMarkdownFrontmatter(localMarkdown);
  const page = resolvePageDocument(frontmatter, localMarkdown, content);
  assert.equal(page.markdown, '# Canonical ePDS docs\n\n[GitHub repository](https://github.com/hypercerts-org/ePDS)\n');
  const compiled = compileExternalDocPage(frontmatter, localMarkdown, content, 'pages/epds.md');
  assert.match(compiled, /# Canonical ePDS docs\n\n\[GitHub repository\]\(https:\/\/github.com\/hypercerts-org\/ePDS\)/);
  const headingless = { sources: { epds: { ...snapshot, markdown: '## 1.0.0\n' } } };
  assert.match(resolvePageDocument(frontmatter, localMarkdown, headingless).markdown, /^\[GitHub repository\]/);
});

test('compiles external Markdown with local frontmatter and generated source metadata', () => {
  const localMarkdown = '---\ntitle: Local title\nexternalDoc: epds\n---\n';
  const externalContent = {
    sources: {
      epds: {
        ...snapshot,
        markdown: '---\ntitle: Upstream title\n---\n# Canonical body',
      },
    },
  };
  const compiled = compileExternalDocPage(
    { title: 'Local title', externalDoc: 'epds' },
    localMarkdown,
    externalContent,
    'pages/epds.md',
  );

  assert.deepEqual(parseMarkdownFrontmatter(compiled), {
    title: 'Local title',
    externalDoc: 'epds',
    __externalDocSource: {
      id: 'epds',
      repo: 'hypercerts-org/ePDS',
      ref: 'main',
      path: 'docs/tutorial.md',
    },
  });
  assert.match(compiled, /\n# Canonical body$/);
  assert.doesNotMatch(compiled, /Upstream title/);
});

test('compiles CRLF external pages and strips CRLF snapshot frontmatter', () => {
  const localMarkdown = '---\r\ntitle: Local title\r\nexternalDoc: epds\r\n---\r\n';
  const externalContent = {
    sources: {
      epds: {
        ...snapshot,
        markdown: '---\r\ntitle: Upstream title\r\n---\r\n# Canonical body',
      },
    },
  };
  const frontmatter = parseMarkdownFrontmatter(localMarkdown);
  const compiled = compileExternalDocPage(
    frontmatter,
    localMarkdown,
    externalContent,
    'pages/epds.md',
  );

  assert.equal(frontmatter.externalDoc, 'epds');
  assert.match(compiled, /\n# Canonical body$/);
  assert.doesNotMatch(compiled, /Upstream title/);
});

test('leaves ordinary local pages unchanged', () => {
  const localMarkdown = '---\ntitle: Local\n---\n# Local page';
  assert.deepEqual(
    resolvePageDocument({ title: 'Local' }, localMarkdown, content),
    { markdown: localMarkdown, externalDoc: null },
  );
});

test('rejects stale local fallback content on external pages', () => {
  const localMarkdown = '---\ntitle: ePDS\nexternalDoc: epds\n---\n# Stale fallback';
  assert.throws(
    () => resolvePageDocument({ title: 'ePDS', externalDoc: 'epds' }, localMarkdown, content, 'pages/epds.md'),
    /pages\/epds.md sets externalDoc and must not contain a local Markdown body/,
  );
});

test('changelog version headings get their release date without changing the heading id text', () => {
  const { addReleaseDates } = require('../lib/external-doc-page');
  const markdown = '# pkg\n\n## 0.2.0\n\n### Minor Changes\n\n## 0.1.0\n\n## 1.0.0 (published by mistake)\n';
  assert.equal(
    addReleaseDates(markdown, { '0.2.0': '2026-11-27', '1.0.0': '2026-10-01' }),
    '# pkg\n\n## 0.2.0 {% release-date date="2026-11-27" /%}\n\n### Minor Changes\n\n## 0.1.0\n\n## 1.0.0 (published by mistake) {% release-date date="2026-10-01" /%}\n',
  );
  assert.equal(addReleaseDates(markdown, undefined), markdown);
});

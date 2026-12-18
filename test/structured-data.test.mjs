import assert from 'node:assert/strict';
import test from 'node:test';
import { FOUNDATION, breadcrumbTrail, pageJsonLd, serializeJsonLd } from '../lib/structured-data.mjs';

const siteUrl = 'https://docs.example.org';
const siteName = 'Example Documentation';

// Same shape as lib/navigation.js: sections and groups have no page of their own.
const navigation = [
  {
    section: 'Guide',
    children: [
      { title: 'Start Here', path: '/guide' },
      { title: 'Evaluations', path: '/core-concepts/evaluations' },
    ],
  },
  {
    section: 'Reference',
    children: [
      { title: 'Overview', path: '/reference' },
      {
        group: 'Lexicons',
        children: [
          { title: 'Introduction', path: '/lexicons/introduction-to-lexicons' },
          {
            title: 'Hypercerts Lexicons',
            path: '/lexicons/hypercerts-lexicons',
            children: [{ title: 'Rights', path: '/lexicons/hypercerts-lexicons/rights' }],
          },
        ],
      },
    ],
  },
];

const names = (crumbs) => crumbs.map((c) => `${c.name} ${c.path}`);

test('breadcrumbs follow the navigation with its labels, like the visible breadcrumb', () => {
  assert.deepEqual(names(breadcrumbTrail({ navigation, path: '/core-concepts/evaluations' })), [
    'Docs /',
    'Guide /guide',
    'Evaluations /core-concepts/evaluations',
  ]);
  assert.deepEqual(names(breadcrumbTrail({ navigation, path: '/lexicons/hypercerts-lexicons/rights' })), [
    'Docs /',
    'Reference /reference',
    'Lexicons /lexicons/introduction-to-lexicons',
    'Hypercerts Lexicons /lexicons/hypercerts-lexicons',
    'Rights /lexicons/hypercerts-lexicons/rights',
  ]);
});

test('every level stays, even one that points to the page itself', () => {
  // The visible breadcrumb reads Docs > Guide > Start Here.
  assert.deepEqual(names(breadcrumbTrail({ navigation, path: '/guide' })), ['Docs /', 'Guide /guide', 'Start Here /guide']);
  assert.deepEqual(names(breadcrumbTrail({ navigation, path: '/lexicons/introduction-to-lexicons' })), [
    'Docs /',
    'Reference /reference',
    'Lexicons /lexicons/introduction-to-lexicons',
    'Introduction /lexicons/introduction-to-lexicons',
  ]);
});

test('no breadcrumbs for the home page or pages outside the navigation', () => {
  assert.equal(breadcrumbTrail({ navigation, path: '/' }), null);
  assert.equal(breadcrumbTrail({ navigation, path: '/not-in-nav' }), null);
});

test('the home page is the WebSite, published by the Foundation', () => {
  const data = pageJsonLd({ siteUrl, siteName, navigation, path: '/', title: siteName, description: 'About.' });
  const [website, webpage] = data['@graph'];
  assert.equal(website['@type'], 'WebSite');
  assert.equal(website['@id'], `${siteUrl}/#website`);
  assert.equal(website.url, siteUrl);
  assert.deepEqual(website.publisher, FOUNDATION);
  assert.equal(webpage['@type'], 'WebPage');
  assert.equal(webpage['@id'], `${siteUrl}/#webpage`);
  assert.equal(webpage.url, siteUrl);
  assert.deepEqual(webpage.isPartOf, { '@id': `${siteUrl}/#website` });
});

test('a content page is a TechArticle with absolute breadcrumb URLs', () => {
  const data = pageJsonLd({
    siteUrl, siteName, navigation, path: '/core-concepts/evaluations', title: 'Evaluations', description: 'Assess work.',
  });
  const [article, breadcrumbs] = data['@graph'];
  assert.equal(article['@type'], 'TechArticle');
  assert.equal(article.headline, 'Evaluations');
  assert.equal(article.description, 'Assess work.');
  assert.equal(article.url, `${siteUrl}/core-concepts/evaluations`);
  assert.equal(article.inLanguage, 'en');
  assert.equal(article.isPartOf['@id'], `${siteUrl}/#website`);
  assert.deepEqual(article.author, FOUNDATION);
  assert.deepEqual(article.publisher, FOUNDATION);
  assert.equal('datePublished' in article || 'dateModified' in article, false);

  // Google requires position, name and item (item may only be left out on the last one).
  assert.equal(breadcrumbs['@type'], 'BreadcrumbList');
  breadcrumbs.itemListElement.forEach((entry, i) => {
    assert.equal(entry['@type'], 'ListItem');
    assert.equal(entry.position, i + 1);
    assert.ok(entry.name);
    assert.match(entry.item, /^https:\/\/docs\.example\.org(\/|$)/);
  });
  assert.equal(breadcrumbs.itemListElement[0].item, siteUrl);
});

test('pages outside the navigation get no BreadcrumbList', () => {
  const data = pageJsonLd({ siteUrl, siteName, navigation, path: '/not-in-nav', title: 'Elsewhere', description: 'x' });
  assert.deepEqual(data['@graph'].map((node) => node['@type']), ['TechArticle']);
});

test('the serializer keeps page text from closing the script element', () => {
  const data = { headline: '</script><script>alert(1)</script> & \u2028' };
  const out = serializeJsonLd(data);
  assert.equal(/[<>&\u2028\u2029]/.test(out), false);
  assert.deepEqual(JSON.parse(out), data);
});

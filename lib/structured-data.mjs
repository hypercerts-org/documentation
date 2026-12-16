/**
 * Structured data (JSON-LD) for the documentation pages.
 *
 * The home page describes the documentation site (WebSite) and itself (WebPage).
 * Every other page is a TechArticle that is part of that site, plus a BreadcrumbList
 * built from the sidebar navigation. The Hypercerts Foundation is the publisher, with
 * the same @id that hypercerts.org gives it.
 */

export const FOUNDATION = {
  '@type': 'Organization',
  '@id': 'https://hypercerts.org/#organization',
  name: 'Hypercerts Foundation',
  url: 'https://hypercerts.org',
};

/**
 * Serialize data for a <script type="application/ld+json"> element. JSON.stringify
 * leaves "<", ">" and "&" as they are, so page text containing "</script>" would close
 * the element. JSON \u escapes keep the markup inert and parse back to the same data.
 */
export function serializeJsonLd(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function absoluteUrl(siteUrl, path) {
  return path === '/' ? siteUrl : `${siteUrl}${path}`;
}

// A section or group has no page of its own; like the header links, it points to its first page.
function firstPath(item) {
  if (item.path) return item.path;
  for (const child of item.children || []) {
    const path = firstPath(child);
    if (path) return path;
  }
  return null;
}

function findTrail(items, targetPath, trail = []) {
  for (const item of items) {
    const crumb = { name: item.section || item.group || item.title, path: firstPath(item) };
    if (item.path === targetPath) return [...trail, crumb];
    if (item.children) {
      const found = findTrail(item.children, targetPath, [...trail, crumb]);
      if (found) return found;
    }
  }
  return null;
}

/**
 * The breadcrumb trail for a page: the docs home, then each level of the navigation
 * down to the page, named with the page's own title. A level that points to the same
 * page as the next one is dropped. Returns null for the home page and for pages that
 * are not in the navigation.
 */
export function breadcrumbTrail({ navigation, path, title }) {
  if (path === '/') return null;
  const trail = findTrail(navigation, path);
  if (!trail) return null;
  const crumbs = [{ name: 'Docs', path: '/' }, ...trail].filter(
    (crumb, i, all) => crumb.path && (i === all.length - 1 || crumb.path !== all[i + 1].path),
  );
  if (title) crumbs[crumbs.length - 1] = { ...crumbs[crumbs.length - 1], name: title };
  return crumbs.length > 1 ? crumbs : null;
}

/**
 * The JSON-LD graph for one page.
 */
export function pageJsonLd({ siteUrl, siteName, navigation, path, title, description }) {
  const url = absoluteUrl(siteUrl, path);
  const website = {
    '@type': 'WebSite',
    '@id': `${siteUrl}/#website`,
    name: siteName,
    url: siteUrl,
  };

  if (path === '/') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        { ...website, description, inLanguage: 'en', publisher: FOUNDATION },
        {
          '@type': 'WebPage',
          '@id': `${siteUrl}/#webpage`,
          url,
          name: title || siteName,
          description,
          inLanguage: 'en',
          isPartOf: { '@id': website['@id'] },
          publisher: FOUNDATION,
        },
      ],
    };
  }

  const graph = [
    {
      '@type': 'TechArticle',
      '@id': `${url}#article`,
      headline: title || siteName,
      description,
      url,
      mainEntityOfPage: url,
      inLanguage: 'en',
      isPartOf: website,
      author: FOUNDATION,
      publisher: FOUNDATION,
    },
  ];

  const crumbs = breadcrumbTrail({ navigation, path, title });
  if (crumbs) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: crumbs.map((crumb, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: crumb.name,
        item: absoluteUrl(siteUrl, crumb.path),
      })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

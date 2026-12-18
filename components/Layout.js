import { useState, useEffect, useRef, useCallback } from 'react';
import { flushSync } from 'react-dom';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Sidebar } from './Sidebar';
import { TableOfContents } from './TableOfContents';
import { getNavigationSection, getPrevNext, navigation } from '../lib/navigation';
import { LastUpdated } from './LastUpdated';
import { Breadcrumbs } from './Breadcrumbs';
import { ThemeToggle } from './ThemeToggle';
import { SearchDialog } from './SearchDialog';
import { AnnouncementBanner } from './AnnouncementBanner';
import { CopyRawButton } from './CopyRawButton';
import noindexPages from '../lib/noindex-pages.json';

const SITE_URL = 'https://docs.hypercerts.org';
const SITE_NAME = 'Hypercerts Documentation';
const DEFAULT_DESCRIPTION =
  'Documentation for the Hypercerts Protocol — structured, verifiable records of impact work built on AT Protocol.';
const OG_IMAGE = `${SITE_URL}/images/hypercerts_logo.png`;

function SectionLinks({ currentSection }) {
  return navigation.map(({ section, children }) => (
    <Link
      key={section}
      href={children[0].path}
      className={`header-nav-link${currentSection === section ? ' header-nav-link-active' : ''}`}
      aria-current={currentSection === section ? 'location' : undefined}
    >
      {section}
    </Link>
  ));
}

export default function Layout({ children, frontmatter }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  // As on hypercerts.org: the header bar is clear at the top of the page and
  // turns frosted once the page scrolls under it.
  const [scrolled, setScrolled] = useState(false);
  const menuButtonRef = useRef(null);
  const searchReturnRef = useRef(null);
  const searchOpenRef = useRef(false);
  const sidebarOpenRef = useRef(false);
  const router = useRouter();
  const currentPath = router.asPath.split('#')[0].split('?')[0];
  const isLanding = currentPath === '/';
  const currentSection = getNavigationSection(currentPath)?.section;
  const { prev, next } = getPrevNext(currentPath);

  const title = frontmatter?.title;
  const pageTitle = !title || title === SITE_NAME
    ? SITE_NAME
    : `${title} - ${SITE_NAME}`;
  const description = frontmatter?.description || DEFAULT_DESCRIPTION;
  const canonicalUrl = `${SITE_URL}${currentPath === '/' ? '' : currentPath}`;
  // Pages that stay reachable but are kept out of search engines (and the sitemap).
  const noindex = noindexPages.includes(currentPath);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': isLanding ? 'WebPage' : 'TechArticle',
    headline: title || SITE_NAME,
    description,
    url: canonicalUrl,
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      logo: {
        '@type': 'ImageObject',
        url: `${SITE_URL}/images/hypercerts_logo.png`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem('sidebar-collapsed');
    if (stored === 'true') {
      setSidebarCollapsed(true);
    }
  }, []);

  useEffect(() => {
    setSidebarOpen(false);
  }, [currentPath]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    searchOpenRef.current = searchOpen;
  }, [searchOpen]);

  useEffect(() => {
    sidebarOpenRef.current = sidebarOpen;
  }, [sidebarOpen]);

  // Closing search, by any route, hands focus back to whatever opened it.
  const closeSearch = useCallback(() => {
    setSearchOpen(false);
    const el = searchReturnRef.current;
    if (el && typeof el.focus === 'function' && el !== document.body) {
      requestAnimationFrame(() => el.focus());
    }
  }, []);

  const openSearch = (e) => {
    searchReturnRef.current = e?.currentTarget || document.activeElement;
    setSearchOpen(true);
  };

  useEffect(() => {
    const handler = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (searchOpenRef.current) {
          closeSearch();
        } else {
          searchReturnRef.current = document.activeElement;
          setSearchOpen(true);
        }
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [closeSearch]);

  // The mobile navigation closes on Escape and hands focus back to its button.
  // While search is open over it, Escape belongs to search.
  useEffect(() => {
    if (!sidebarOpen) return;
    const handler = (e) => {
      if (e.key === 'Escape' && !searchOpenRef.current) {
        setSidebarOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [sidebarOpen]);

  // The mobile navigation only exists on small screens: if the screen grows
  // past that (a rotation, a resize), close it so the page isn't left inert.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 769px)');
    const onChange = (e) => {
      if (!e.matches || !sidebarOpenRef.current) return;
      // The menu button disappears at this width, and the browser may already
      // have dropped its focus to the body; keep focus somewhere useful.
      const active = document.activeElement;
      const lost = !active || active === document.body || active === menuButtonRef.current;
      // Render now, so the page is no longer inert when it takes focus.
      flushSync(() => setSidebarOpen(false));
      if (lost) document.getElementById('main-content')?.focus({ preventScroll: true });
    };
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, []);

  // Code, tables and diagrams that scroll sideways become focusable regions,
  // so keyboard users can scroll them in every browser; ones that fit stay
  // out of the tab order.
  useEffect(() => {
    const main = document.getElementById('main-content');
    if (!main) return;
    // The text of the nearest heading before an element, without its anchor.
    const headingBefore = (el) => {
      const textOf = (h) => {
        const copy = h.cloneNode(true);
        copy.querySelectorAll('.heading-anchor, .release-date').forEach((n) => n.remove());
        return copy.textContent.trim();
      };
      for (let node = el; node && node !== main; node = node.parentElement) {
        for (let prev = node.previousElementSibling; prev; prev = prev.previousElementSibling) {
          if (/^H[1-4]$/.test(prev.tagName)) return textOf(prev);
          const inner = prev.querySelectorAll ? prev.querySelectorAll('h1, h2, h3, h4') : [];
          if (inner.length) return textOf(inner[inner.length - 1]);
        }
      }
      return '';
    };
    // Each region is named after what it shows, so several on a page stay distinct.
    const nameOf = (el) => {
      if (el.matches('.codeblock-pre')) {
        const heading = headingBefore(el.closest('.codeblock') || el);
        const base = el.dataset.label || 'Code';
        return heading ? `${base}: ${heading}` : base;
      }
      if (el.matches('.table-scroll')) {
        const heading = headingBefore(el);
        return heading ? `Table: ${heading}` : 'Table';
      }
      const svg = el.querySelector('svg');
      return svg?.getAttribute('aria-label') || svg?.querySelector('title')?.textContent || 'Diagram';
    };
    const update = () => {
      main.querySelectorAll('.codeblock-pre, .table-scroll, .guide-diagram-scroll').forEach((el) => {
        if (el.scrollWidth > el.clientWidth + 1) {
          el.tabIndex = 0;
          el.setAttribute('role', 'region');
          el.setAttribute('aria-label', nameOf(el));
        } else {
          el.removeAttribute('tabindex');
          el.removeAttribute('role');
          el.removeAttribute('aria-label');
        }
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(main);
    // A focused link inside a scrolling table is brought fully into view.
    const onFocusIn = (e) => {
      const scroller = e.target.closest?.('.table-scroll');
      // Keyboard focus only: a mouse click must not slide the table under the pointer.
      if (!e.target.matches?.(':focus-visible')) return;
      if (scroller && e.target !== scroller && scroller.scrollWidth > scroller.clientWidth + 1) {
        e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    };
    main.addEventListener('focusin', onFocusIn);
    return () => {
      observer.disconnect();
      main.removeEventListener('focusin', onFocusIn);
    };
  }, [currentPath]);

  const toggleCollapsed = () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('sidebar-collapsed', String(next));
    }
  };

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <link rel="icon" href="/images/hypercerts_logo.png" type="image/png" />
        <link rel="apple-touch-icon" href="/images/hypercerts_logo.png" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="description" content={description} />
        {noindex && <meta name="robots" content="noindex" />}
        <link rel="canonical" href={canonicalUrl} />

        {/* Open Graph */}
        <meta property="og:type" content={isLanding ? 'website' : 'article'} />
        <meta property="og:title" content={pageTitle} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:site_name" content={SITE_NAME} />
        <meta property="og:image" content={OG_IMAGE} />
        <meta property="og:locale" content="en_US" />

        {/* Twitter Card */}
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={pageTitle} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={OG_IMAGE} />

        {/* JSON-LD structured data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />

        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var d=document.documentElement;var t=localStorage.getItem('theme');if(t==='dark'){d.classList.add('dark')}else if(t==='light'){d.classList.remove('dark')}else if(window.matchMedia('(prefers-color-scheme:dark)').matches){d.classList.add('dark')}}catch(e){}})()`
          }}
        />
      </Head>

      <AnnouncementBanner />

      <header
        className={`layout-header${isLanding ? ' layout-header-landing' : ''}${
          scrolled || sidebarOpen ? ' layout-header-solid' : ''
        }`}
      >
        <a href="#main-content" className="skip-to-content">Skip to content</a>
        <div className="layout-header-inner">
          <div className="header-start">
          <Link href="/" className="layout-logo">
            <img
              src="/images/brand/logo-horizontal.svg"
              alt="Hypercerts"
              width="1929"
              height="340"
              className="layout-logo-icon layout-logo-light"
            />
            <img
              src="/images/brand/logo-horizontal-inverted.svg"
              alt="Hypercerts"
              width="1929"
              height="340"
              className="layout-logo-icon layout-logo-dark"
            />
            <span className="layout-logo-badge">Docs</span>
          </Link>
          </div>
          <nav className="header-nav" aria-label="Main navigation">
            <SectionLinks currentSection={currentSection} />
          </nav>
          <div className="header-end">
          <button
            className="search-icon-btn"
            onClick={openSearch}
            type="button"
            aria-label="Search"
          >
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M12.01 12a4.25 4.25 0 1 0-6.02-6 4.25 4.25 0 0 0 6.02 6Zm0 0 3.24 3.25" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
            </svg>
          </button>
          <button
            className="search-pill"
            onClick={openSearch}
            type="button"
          >
            <svg className="search-pill-icon" viewBox="0 0 20 20" fill="none" width="16" height="16">
              <path d="M12.01 12a4.25 4.25 0 1 0-6.02-6 4.25 4.25 0 0 0 6.02 6Zm0 0 3.24 3.25" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
            </svg>
            <span className="search-pill-text">Find something...</span>
            <kbd className="search-pill-kbd"><span>⌘</span>K</kbd>
          </button>
          <ThemeToggle />
          <a href="https://hypercerts.org" className="header-site-link">
            hypercerts.org
            <span className="header-site-link-arrow" aria-hidden="true">↗</span>
          </a>
          <a
            href="https://github.com/hypercerts-org"
            className="header-icon-link"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub repository"
          >
            <svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor">
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
          </a>
          {!isLanding && (
            <button
              ref={menuButtonRef}
              className={`hamburger-btn${sidebarOpen ? ' hamburger-btn-open' : ''}`}
              onClick={() => setSidebarOpen((open) => !open)}
              type="button"
              aria-expanded={sidebarOpen}
              aria-controls="docs-sidebar"
              aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'}
            >
              <span className="hamburger-icon" aria-hidden="true">
                <span />
                <span />
              </span>
            </button>
          )}
          </div>
        </div>
      </header>

      {isLanding && (
        <nav className="landing-section-nav" aria-label="Documentation sections">
          <SectionLinks />
        </nav>
      )}

      <div className={`layout-container${isLanding ? ' layout-container-landing' : ''}`}>
        {!isLanding && (
          <Sidebar
            isOpen={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            collapsed={sidebarCollapsed}
            onToggleCollapse={toggleCollapsed}
          />
        )}

        <main
          className={`layout-content${isLanding ? ' docs-landing' : ''}`}
          id="main-content"
          tabIndex={-1}
          data-section={currentSection || undefined}
          inert={sidebarOpen || undefined}
        >
          {!isLanding && (
            <div className="page-head">
              <Breadcrumbs />
              {frontmatter && <CopyRawButton />}
            </div>
          )}
          {/* Mounted on the landing page too, so it can remove the line it appended on the page before */}
          <LastUpdated hidden={isLanding} />
          <article>{children}</article>


          {!isLanding && (prev || next) && (
            <nav className="pagination" aria-label="Page navigation">
              <div className="pagination-prev">
                {prev && (
                  <Link href={prev.path} className="pagination-link">
                    <span className="pagination-label">Previous</span>
                    <span className="pagination-title">{prev.title}</span>
                  </Link>
                )}
              </div>
              <div className="pagination-next">
                {next && (
                  <Link href={next.path} className="pagination-link">
                    <span className="pagination-label">Next</span>
                    <span className="pagination-title">{next.title}</span>
                  </Link>
                )}
              </div>
            </nav>
          )}

          {/* The docs are covered by hypercerts.org's legal pages */}
          <footer className="layout-footer">
            <span>Hypercerts Foundation</span>
            <ul className="layout-footer-links">
              <li><a href="https://hypercerts.org/privacy">Privacy</a></li>
              <li><a href="https://hypercerts.org/terms">Terms</a></li>
              <li><a href="https://hypercerts.org/imprint">Imprint</a></li>
            </ul>
          </footer>
        </main>

        {!isLanding && (
          <aside className="layout-toc" inert={sidebarOpen || undefined}>
            <TableOfContents />
          </aside>
        )}
      </div>
      <SearchDialog isOpen={searchOpen} onClose={closeSearch} />
    </>
  );
}

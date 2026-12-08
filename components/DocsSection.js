import Link from 'next/link';

/**
 * A section introduction and its curated links on the documentation landing page.
 * Sections open with a mono index, as on hypercerts.org; the number comes from a
 * CSS counter, so the order in the page sets it.
 */
export function DocsSection({ title, href, icon, description, layout = 'cards', children }) {
  const headingId = `docs-${icon}`;

  return (
    <section className={`docs-section docs-section-${layout}`} aria-labelledby={headingId}>
      <div className="docs-section-intro">
        <span className="docs-section-index" aria-hidden="true" />
        <h2 id={headingId}>
          <Link href={href} className="docs-section-title">
            {title}
            <svg className="docs-section-arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12h16m-6-6 6 6-6 6" />
            </svg>
          </Link>
        </h2>
        <p>{description}</p>
      </div>
      <div className="docs-section-links">{children}</div>
    </section>
  );
}

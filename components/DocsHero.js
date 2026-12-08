import React from 'react';
import { Heading } from '@hypercerts-org/ui-react';

/**
 * The documentation landing hero, in the hypercerts.org layout: the statement
 * on a white panel, beside a panel of the site's canopy gradient with the
 * Hypercerts seal. The gradient panel is decoration only.
 */
export function DocsHero({ eyebrow, title, turn, children }) {
  return (
    <header className="docs-hero">
      <div className="docs-hero-content">
        {eyebrow && (
          <p className="docs-hero-eyebrow">
            <span className="docs-hero-dot" aria-hidden="true" />
            {eyebrow}
          </p>
        )}
        <Heading level={1} size="display-3" turn={turn} className="docs-hero-heading">
          {title}
        </Heading>
        <div className="docs-hero-standfirst">{children}</div>
      </div>
      <div className="docs-hero-field" aria-hidden="true">
        <img className="docs-hero-mark" src="/images/brand/seal-ghost.svg" alt="" width="280" height="280" />
      </div>
    </header>
  );
}

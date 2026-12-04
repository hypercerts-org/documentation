import React from 'react';
import { Banner } from '@hypercerts-org/ui-react';

const TONES = { info: 'info', note: 'info', warning: 'warning', danger: 'danger', success: 'success' };

/* Words a screen reader hears before callouts whose tone matters, since the
   tone is otherwise carried only by the icon and colour. */
const SPOKEN = { warning: 'Warning: ', danger: 'Important: ' };

/**
 * A callout in page content, rendered with the design system's Banner.
 * It is static text, so it is a note rather than the Banner's default live region.
 */
export function Callout({ type = 'info', title, children }) {
  const tone = TONES[type] || 'info';
  const spoken = SPOKEN[tone];
  return (
    <Banner
      tone={tone}
      title={title && spoken ? <><span className="visually-hidden">{spoken}</span>{title}</> : title}
      className={`callout callout-${tone}`}
      role="note"
    >
      {spoken && !title ? <span className="visually-hidden">{spoken}</span> : null}
      {children}
    </Banner>
  );
}

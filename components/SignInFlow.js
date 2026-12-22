import { useId, useState } from 'react';
import { Button } from '@hypercerts-org/ui-react';
import styles from './SignInFlow.module.css';

// Horizontal positions are percentages so the labels stay legible on a phone.
const browser = 14;
const server = 50;
const certified = 86;
const lanes = [
  [browser, 'Browser', 'follows redirects'],
  [server, 'Your server', 'runs the OAuth client'],
  [certified, 'Certified', 'signs users in'],
];
const steps = [
  {
    title: 'Start sign-in',
    detail: 'The user clicks “Sign in with Certified”. The browser opens your login route. Your server remembers which browser started the request.',
    messages: [[browser, server, 'GET /login']],
  },
  {
    title: 'Send the authorization request',
    detail: 'Your server sends the client ID, callback URL and scopes to Certified. Certified checks your public metadata and returns a short-lived request URI.',
    messages: [[server, certified, 'Push request'], [certified, server, 'request_uri']],
  },
  {
    title: 'Redirect the browser',
    detail: 'Your server redirects the browser to the authorization URL. The request URI tells Certified which sign-in attempt to open.',
    messages: [[server, browser, 'Redirect']],
  },
  {
    title: 'Sign in and review access',
    detail: 'The user signs in on Certified, reviews the permissions your app requested, and allows or refuses access. Your app receives only what was granted.',
    messages: [[browser, certified, 'Sign-in and consent']],
  },
  {
    title: 'Return to your callback',
    detail: 'Certified redirects the browser to your callback with a single-use authorization code. The browser passes the code to your server, not an access token.',
    messages: [[certified, browser, 'Redirect with code'], [browser, server, 'GET /callback']],
  },
  {
    title: 'Exchange the code',
    detail: 'Your server exchanges the code directly with Certified. The OAuth client verifies the account ID (DID) and receives tokens for the permissions granted.',
    messages: [[server, certified, 'Send code'], [certified, server, 'Tokens + DID']],
  },
  {
    title: 'Read the email if allowed',
    detail: 'If the user agreed to share their email, your server can read the address and its verification status. Skip this step for sign-in by DID alone.',
    messages: [[server, certified, 'getSession'], [certified, server, 'Email + status']],
  },
  {
    title: 'Start your app session',
    detail: 'Your server checks local access rules and sends a session cookie to the browser. The browser uses that cookie for subsequent requests to your app.',
    messages: [[server, browser, 'Session cookie']],
  },
];

const rowHeight = 30;
const headerHeight = 68;
const messages = steps.flatMap(step => step.messages);
const height = headerHeight + messages.length * rowHeight;

/** A sequence diagram with one highlighted exchange and a matching text explanation. */
export function SignInFlow() {
  const [index, setIndex] = useState(0);
  const id = useId();
  const step = steps[index];
  const move = delta => setIndex(current => Math.max(0, Math.min(current + delta, steps.length - 1)));

  return (
    <figure className={`guide-diagram ${styles.flow}`}>
      <svg width="100%" height={height} role="img" aria-labelledby={id} textAnchor="middle">
        <title id={id}>Sign-in requests between the browser, your server and Certified</title>
        <defs>
          {['normal', 'active'].map(state => (
            <marker key={state} id={`${id}-${state}`} markerWidth="7" markerHeight="8"
              refX="7" refY="4" orient="auto" markerUnits="userSpaceOnUse">
              <path className={state === 'active' ? 'gd-arrowhead-accent' : 'gd-arrowhead'} d="M0 0L7 4L0 8Z" />
            </marker>
          ))}
        </defs>
        {lanes.map(([x, name, role]) => (
          <g key={name}>
            <rect className={x === server ? 'gd-panel gd-panel-accent' : 'gd-panel'}
              x={x === server ? '34%' : `${x - 13}%`} y="4" width={x === server ? '32%' : '26%'} height="54" rx="10" />
            {x === certified ? (
              <>
                <image className="gd-logo-light" href="/images/certified_wordmark_black.svg" x="76%" y="14" width="20%" height="15" />
                <image className="gd-logo-dark" href="/images/certified_wordmark_white.svg" x="76%" y="14" width="20%" height="15" />
              </>
            ) : <text className="gd-title" x={`${x}%`} y="26">{name}</text>}
            <text className="gd-caption" x={`${x}%`} y="44">{role}</text>
            <line x1={`${x}%`} x2={`${x}%`} y1="58" y2={height} stroke="var(--color-border-strong)" strokeDasharray="3 4" />
          </g>
        ))}
        {steps.map((item, i) => {
          const top = headerHeight + messages.indexOf(item.messages[0]) * rowHeight;
          const size = rowHeight * item.messages.length;
          const active = i === index;
          return (
            <g key={item.title} transform={`translate(0 ${top})`} className={active ? styles.active : undefined}>
              {active && <rect width="100%" height={size} rx="8" fill="var(--hc-surface-tint)" />}
              {item.messages.map(([from, to, label], j) => {
                const center = `${(from + to) / 2}%`;
                const width = label.length * 6.5 + 18;
                return (
                  <g key={label} transform={`translate(0 ${j * rowHeight + 15})`}>
                    <g className={styles.arrow}>
                      <line x1={`${from}%`} x2={`${to}%`} className={active ? 'gd-flow-accent' : 'gd-flow'}
                        markerEnd={`url(#${id}-${active ? 'active' : 'normal'})`} />
                      {active && (
                        <circle className={styles.packet} cx={`${from}%`} r="4"
                          style={{ '--distance': `${to - from}%`, animationDelay: `${j * 550}ms` }} />
                      )}
                    </g>
                    <rect className={`gd-pill ${styles.pill}`} x={center} transform={`translate(${-width / 2} -10)`}
                      width={width} height="20" rx="6" />
                    <text className={styles.label} x={center} y="4">{label}</text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
      <figcaption>
        <div className={styles.controls} role="group" aria-label="Sign-in steps" onKeyDown={event => {
          if (event.altKey || event.metaKey || event.ctrlKey) return;
          if (event.key === 'ArrowLeft') move(-1);
          if (event.key === 'ArrowRight') move(1);
        }}>
          <Button type="button" variant="secondary" size="sm" aria-disabled={index === 0} onClick={() => move(-1)}>
            <span aria-hidden="true">←</span> Previous
          </Button>
          <span>{index + 1} / {steps.length}</span>
          <Button type="button" size="sm" onClick={() => index === steps.length - 1 ? setIndex(0) : move(1)}>
            {index === steps.length - 1 ? 'Restart' : 'Next'} <span aria-hidden="true">{index === steps.length - 1 ? '↺' : '→'}</span>
          </Button>
        </div>
        <div className={styles.caption} aria-live="polite" aria-atomic="true">
          <strong>Step {index + 1}: {step.title}</strong>
          {step.detail}
        </div>
      </figcaption>
    </figure>
  );
}

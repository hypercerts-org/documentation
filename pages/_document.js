import { Html, Head, Main, NextScript } from 'next/document';

const plausibleInitScript =
  'window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}};plausible.init({endpoint:"/m/e"});';

const analyticsEnabled =
  process.env.VERCEL_ENV === 'production' || Boolean(process.env.PLAUSIBLE_SCRIPT_URL?.trim());

export default function Document() {
  return (
    <Html lang="en" data-hc-theme="hypercerts">
      <Head>
        {analyticsEnabled && (
          <>
            <script async src="/m/s.js" />
            <script dangerouslySetInnerHTML={{ __html: plausibleInitScript }} />
          </>
        )}
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}

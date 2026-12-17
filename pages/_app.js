import '@hypercerts-org/ui-react/styles.css';
import '../styles/globals.css';
import Layout from '../components/Layout';
import { Callout } from '../components/Callout';
import { Heading } from '../components/Heading';
import { CardLink } from '../components/CardLink';
import { CodeBlock } from '../components/CodeBlock';
import { Link } from '../components/Link';
import { CardGrid } from '../components/CardGrid';
import { DocsSection } from '../components/DocsSection';
import { MermaidDiagram } from '../components/MermaidDiagram';
import { TrustTimeline } from '../components/TrustTimeline';
import { AccountRecordsDiagram } from '../components/AccountRecordsDiagram';
import { SharedLanguageDiagram } from '../components/SharedLanguageDiagram';
import { StackDiagram } from '../components/StackDiagram';
import { SignInFlow } from '../components/SignInFlow';
import { Analytics } from '@vercel/analytics/next';
import NextLink from 'next/link';
import { UIProvider } from '@hypercerts-org/ui-react';
import { DocsHero } from '../components/DocsHero';
import { ReleaseDate } from '../components/ReleaseDate';
import { Geist_Mono, Instrument_Sans } from 'next/font/google';

// The same two families and settings as hypercerts.org.
const instrument = Instrument_Sans({ subsets: ['latin'], display: 'swap' });
const geistMono = Geist_Mono({ subsets: ['latin'], display: 'swap' });

const components = {
  Callout,
  Heading,
  CardLink,
  CodeBlock,
  Fence: CodeBlock,
  Link,
  CardGrid,
  DocsSection,
  MermaidDiagram,
  TrustTimeline,
  AccountRecordsDiagram,
  SharedLanguageDiagram,
  StackDiagram,
  SignInFlow,
  DocsHero,
  ReleaseDate,
};

export default function App({ Component, pageProps }) {
  return (
    <UIProvider link={NextLink}>
      <style jsx global>{`
        :root {
          --font-instrument: ${instrument.style.fontFamily};
          --font-geist-mono: ${geistMono.style.fontFamily};
        }
      `}</style>
      <Layout frontmatter={pageProps.markdoc?.frontmatter}>
        <Component {...pageProps} components={components} />
        <Analytics />
      </Layout>
    </UIProvider>
  );
}

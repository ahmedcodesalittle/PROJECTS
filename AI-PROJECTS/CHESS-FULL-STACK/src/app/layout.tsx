import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { AccountKeeper } from '@/features/account/AccountKeeper';
import { Dresser } from '@/features/settings/Dresser';
import { SiteNav } from '@/ui/SiteNav';
import { SidelineMark } from '@/ui/icons';
import { BEFORE_FIRST_PAINT } from './firstPaint';
import './globals.css';

const schibsted = localFont({
  src: '../fonts/schibsted-grotesk-latin-wght-normal.woff2',
  weight: '400 900',
  variable: '--font-schibsted',
});

const literata = localFont({
  src: [
    { path: '../fonts/literata-latin-wght-normal.woff2', style: 'normal' },
    { path: '../fonts/literata-latin-wght-italic.woff2', style: 'italic' },
  ],
  weight: '200 900',
  variable: '--font-literata',
  preload: false,
});

export const metadata: Metadata = {
  title: { default: 'Sideline', template: '%s | Sideline' },
  description: 'Chess on paper, wood and stone. Play a game, find where it turned, and try the move you missed.',
};

export const viewport: Viewport = { themeColor: '#e4d3b8' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${schibsted.variable} ${literata.variable}`}
      data-theme="wood"
      data-mode="light"
      data-coordinates="outside"
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: BEFORE_FIRST_PAINT }} />
      </head>
      <body>
        <Dresser />
        <AccountKeeper />
        <div className="curtain" aria-hidden="true" />
        <div className="page">
          <header className="masthead">
            <Link href="/" className="wordmark">
              <SidelineMark />
              <span>Sideline</span>
            </Link>
            <SiteNav />
          </header>
          {children}
        </div>
      </body>
    </html>
  );
}

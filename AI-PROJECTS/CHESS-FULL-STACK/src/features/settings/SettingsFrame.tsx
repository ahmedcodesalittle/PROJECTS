'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { BackIcon } from '@/ui/icons';
import { SECTIONS } from './sections';

/** A list beside the page on a wide screen. On a phone, the list and each section are separate pages. */
export function SettingsFrame({ children }: { children: ReactNode }) {
  const here = usePathname();
  const atIndex = here === '/settings';
  return (
    <main className="settings" data-at={atIndex ? 'index' : 'section'}>
      <nav className="settings-nav" aria-label="Settings">
        <h1 className="mb-3 text-title font-bold">Settings</h1>
        {SECTIONS.map(({ href, label }, index) => (
          <Link key={href} href={href} aria-current={here === href || (atIndex && index === 0) ? 'page' : undefined}>
            {label}
          </Link>
        ))}
        <Link href="/credits">Credits</Link>
      </nav>
      <div className="settings-page">
        <Link href="/settings" className="settings-back">
          <BackIcon />
          All settings
        </Link>
        {children}
      </div>
    </main>
  );
}

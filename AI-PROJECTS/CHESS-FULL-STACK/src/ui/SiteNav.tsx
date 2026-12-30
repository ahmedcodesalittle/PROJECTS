'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AccountLink } from '@/features/account/AccountLink';

const PAGES = [
  { href: '/games', label: 'Games' },
  { href: '/puzzles', label: 'Puzzles' },
  { href: '/settings', label: 'Settings' },
];

export function SiteNav() {
  const here = usePathname();
  return (
    <nav className="site-nav" aria-label="Main">
      {PAGES.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={here.startsWith(href) ? 'page' : undefined}>
          {label}
        </Link>
      ))}
      <AccountLink />
    </nav>
  );
}

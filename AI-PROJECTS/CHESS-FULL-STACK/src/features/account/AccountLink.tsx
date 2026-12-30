'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSettings } from '@/features/settings/settings';
import { useOwner } from '@/lib/owner';
import { PieceArt } from '@/ui/PieceArt';
import { ACCOUNTS_ON } from './configured';
import { signInPath } from './paths';

/** "Sign in" for a guest, and the player's own piece for a member. */
export function AccountLink() {
  const here = usePathname();
  const favourite = useSettings((settings) => settings.favourite);
  const member = useOwner() !== null;
  if (!ACCOUNTS_ON || here === '/sign-in') return null;
  if (!member) {
    return (
      <Link href={signInPath(here)} className="site-nav-sign-in">
        Sign in
      </Link>
    );
  }
  return (
    <Link href="/settings/account" className="site-nav-you" aria-label="Your account">
      <PieceArt color="w" type={favourite} size={30} />
    </Link>
  );
}

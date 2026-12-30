import { type NextRequest, NextResponse } from 'next/server';
import { ACCOUNTS_ON } from '@/features/account/configured';
import { safePath } from '@/features/account/paths';
import { visitorClient } from '@/features/account/server';

/** Google, and links in emails, send people back here with a code to swap for a session. */
export async function GET({ nextUrl }: NextRequest) {
  const code = nextUrl.searchParams.get('code');
  const next = safePath(nextUrl.searchParams.get('next'));
  if (ACCOUNTS_ON && code) {
    const client = await visitorClient();
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, nextUrl.origin));
  }
  const back = new URL('/sign-in', nextUrl.origin);
  back.searchParams.set('problem', nextUrl.searchParams.get('error') === 'access_denied' ? 'cancelled' : 'failed');
  if (next !== '/') back.searchParams.set('next', next);
  return NextResponse.redirect(back);
}

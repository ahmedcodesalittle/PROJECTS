import { timingSafeEqual } from 'node:crypto';
import { type NextRequest, NextResponse } from 'next/server';
import { ACCOUNTS_ON } from '@/features/account/configured';
import { adminClient } from '@/features/account/server';

function isScheduled(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const sent = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return sent.length === expected.length && timingSafeEqual(sent, expected);
}

/** Supabase pauses a free project that nobody uses for a week. Vercel calls this once a day so that somebody has. */
export async function GET(request: NextRequest) {
  if (!ACCOUNTS_ON || !isScheduled(request)) return new NextResponse(null, { status: 401 });
  const client = adminClient();
  const answers = await Promise.all([
    client.from('profiles').select('id').limit(1),
    client.from('games').select('id').order('saved_at', { ascending: false }).limit(1),
  ]);
  const awake = answers.every(({ error }) => !error);
  return NextResponse.json({ awake }, { status: awake ? 200 : 502 });
}

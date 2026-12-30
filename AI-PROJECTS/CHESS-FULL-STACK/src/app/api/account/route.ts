import { type NextRequest, NextResponse } from 'next/server';
import { ACCOUNTS_ON } from '@/features/account/configured';
import { adminClient, visitorClient } from '@/features/account/server';

/** Closes the account of whoever asks. The database removes their profile, games and puzzles along with the login. */
export async function DELETE(request: NextRequest) {
  if (!ACCOUNTS_ON) return new NextResponse(null, { status: 404 });
  // Browsers always name the site a DELETE comes from. Another site has no business asking.
  const origin = request.headers.get('origin');
  if (!origin || new URL(origin).host !== request.headers.get('host')) {
    return NextResponse.json({ problem: 'wrong-site' }, { status: 403 });
  }
  const visitor = await visitorClient();
  // Asks the server rather than trusting the cookie.
  const { data, error } = await visitor.auth.getUser();
  if (error || !data.user) return NextResponse.json({ problem: 'signed-out' }, { status: 401 });

  const { error: failure } = await adminClient().auth.admin.deleteUser(data.user.id);
  if (failure) return NextResponse.json({ problem: 'failed' }, { status: 502 });
  return new NextResponse(null, { status: 204 });
}

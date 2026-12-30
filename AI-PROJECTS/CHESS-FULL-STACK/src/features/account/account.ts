import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { create } from 'zustand';
import { onEdit } from '@/lib/ledger';
import { currentOwner, setOwner } from '@/lib/owner';
import { ACCOUNTS_ON } from './configured';
import { forgetProfile, keepProfile, openProfile } from './profile';
import { TablesMissing, supabaseRemote } from './remote';
import { adoptGuestGames, countGuestGames, countUnsent, forgetAccount, syncRecords } from './sync';

/** How the account's games stand with the server. */
export type Saving = 'saved' | 'saving' | 'unreachable' | 'unready';

type Account = {
  email: string | null;
  /** Signed in with a password rather than through Google. */
  hasPassword: boolean;
  saving: Saving;
  /** Counts the times that games arrived from elsewhere, so that lists know to look again. */
  arrivals: number;
  /** Guest games added a moment ago, for as long as that is worth mentioning. */
  justAdded: number;
};

export const useAccount = create<Account>(() => ({
  email: null,
  hasPassword: false,
  // Nothing is known to be safe until the server has answered.
  saving: 'saving',
  arrivals: 0,
  justAdded: 0,
}));

const SOON = 2500;
const RETRY = 30_000;
const MENTIONED_FOR = 8000;

let client: SupabaseClient | null = null;
let syncing: Promise<void> | null = null;
let again = false;
let timer = 0;
let stopProfile: (() => void) | null = null;

const hasSession = () => /(^|; )sb-[^=;]*-auth-token(\.\d+)?=/.test(document.cookie);

const noteArrival = () => useAccount.setState(({ arrivals }) => ({ arrivals: arrivals + 1 }));

async function getClient(): Promise<SupabaseClient> {
  const { accountClient } = await import('./client');
  if (client) return client;
  client = accountClient();
  client.auth.onAuthStateChange((_event, session) => {
    // Supabase holds a lock while it tells us, so anything that asks it a question has to wait until it has finished.
    window.setTimeout(() => (session ? welcome(session) : checkGone()));
  });
  return client;
}

/** Called once when the page opens. For a guest it does nothing, and downloads nothing. */
export async function openAccount(): Promise<void> {
  if (!ACCOUNTS_ON) return;
  if (!hasSession()) {
    if (currentOwner()) leave();
    return;
  }
  await getClient();
}

function welcome({ user }: Session) {
  if (user.is_anonymous) return;
  const returning = currentOwner() === user.id;
  const { email, hasPassword } = useAccount.getState();
  const known = email === (user.email ?? null) && hasPassword === (user.app_metadata.provider === 'email');
  if (!known) useAccount.setState({ email: user.email ?? null, hasPassword: user.app_metadata.provider === 'email' });
  if (returning && stopProfile) return;

  setOwner(user.id);
  if (!returning) noteArrival();
  stopProfile?.();
  stopProfile = keepProfile(user.id, getClient);
  const fullName: unknown = user.user_metadata.full_name;
  openProfile(user.id, getClient, typeof fullName === 'string' ? fullName : '').catch(() => {});
  sync();
}

/** No session can mean signed out, or only that the server could not be asked. The cookie tells them apart. */
function checkGone() {
  if (hasSession()) useAccount.setState({ saving: 'unreachable' });
  else if (currentOwner()) leave();
}

function leave() {
  stopProfile?.();
  stopProfile = null;
  forgetProfile();
  window.clearTimeout(timer);
  setOwner(null);
  useAccount.setState({ email: null, hasPassword: false, saving: 'saving', justAdded: 0 });
  noteArrival();
}

/** Sends and fetches everything outstanding. One at a time, with another straight after if more turned up meanwhile. */
export function sync(): Promise<void> {
  if (syncing) {
    again = true;
    return syncing;
  }
  window.clearTimeout(timer);
  syncing = syncNow().finally(() => {
    syncing = null;
    if (!again) return;
    again = false;
    syncSoon();
  });
  return syncing;
}

async function syncNow() {
  const owner = currentOwner();
  if (!owner) return;
  useAccount.setState({ saving: 'saving' });
  try {
    const arrived = await syncRecords(supabaseRemote(await getClient()), owner);
    if (currentOwner() !== owner) return;
    useAccount.setState({ saving: 'saved' });
    if (arrived) noteArrival();
  } catch (error) {
    if (currentOwner() !== owner) return;
    useAccount.setState({ saving: error instanceof TablesMissing ? 'unready' : 'unreachable' });
    timer = window.setTimeout(sync, RETRY);
  }
}

function syncSoon() {
  window.clearTimeout(timer);
  timer = window.setTimeout(sync, SOON);
}

/** Keeps the account level with the server for as long as the page is open. */
export function watchAccount(): () => void {
  if (!ACCOUNTS_ON) return () => {};
  const signedIn = (then: () => void) => () => {
    if (currentOwner() && client) then();
  };
  const onReturn = signedIn(() => sync());
  const onVisibility = () => onReturn();
  const stopEdits = onEdit(signedIn(syncSoon));
  window.addEventListener('online', onReturn);
  document.addEventListener('visibilitychange', onVisibility);
  return () => {
    stopEdits();
    window.removeEventListener('online', onReturn);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}

const callbackUrl = (next: string) => `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

export async function signInWithGoogle(next: string): Promise<void> {
  const { auth } = await getClient();
  const { error } = await auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: callbackUrl(next), queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const { auth } = await getClient();
  const { error } = await auth.signInWithPassword({ email, password });
  if (error) throw error;
}

/** Returns false if there is an email to confirm before the account can be used. */
export async function createWithEmail(email: string, password: string, next: string): Promise<boolean> {
  const { auth } = await getClient();
  const { data, error } = await auth.signUp({ email, password, options: { emailRedirectTo: callbackUrl(next) } });
  if (error) throw error;
  return data.session !== null;
}

export async function sendPasswordLink(email: string): Promise<void> {
  const { auth } = await getClient();
  const { error } = await auth.resetPasswordForEmail(email, { redirectTo: callbackUrl('/settings/account') });
  if (error) throw error;
}

export async function changePassword(password: string): Promise<void> {
  const { auth } = await getClient();
  const { error } = await auth.updateUser({ password });
  if (error) throw error;
}

export async function addGuestGames(): Promise<void> {
  const owner = currentOwner();
  if (!owner) return;
  const added = await countGuestGames();
  await adoptGuestGames(owner);
  useAccount.setState({ justAdded: added });
  window.setTimeout(() => useAccount.setState({ justAdded: 0 }), MENTIONED_FOR);
  noteArrival();
  await sync();
}

/** Tries to send what is left, and says how many games still have not made it. */
export async function gamesLeftBehind(): Promise<number> {
  const owner = currentOwner();
  if (!owner) return 0;
  await sync();
  return countUnsent(owner);
}

export async function signOut(everywhere: boolean): Promise<void> {
  const owner = currentOwner();
  const { auth } = await getClient();
  const { error } = await auth.signOut({ scope: everywhere ? 'global' : 'local' });
  // Signing out here always works. Signing out other devices needs the server to have heard.
  if (error && everywhere) throw error;
  if (owner) await forgetAccount(owner);
  leave();
}

export async function closeAccount(): Promise<void> {
  const owner = currentOwner();
  const response = await fetch('/api/account', { method: 'DELETE' });
  if (!response.ok) throw new Error('The account is still open');
  const { auth } = await getClient();
  await auth.signOut({ scope: 'local' });
  if (owner) await forgetAccount(owner, true);
  leave();
}

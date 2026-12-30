import type { SupabaseClient } from '@supabase/supabase-js';
import type { PieceSymbol } from 'chess.js';
import { useSettings } from '@/features/settings/settings';
import { need } from './remote';

type Profile = { name: string; favourite: PieceSymbol };
type GetClient = () => Promise<SupabaseClient>;

const LONGEST = 20;
const PAUSE = 800;

/** Set while a change made here has not reached the server, even across a reload. */
const WAITING = 'sideline:profile-waiting';

function markWaiting(waiting: boolean) {
  try {
    if (waiting) localStorage.setItem(WAITING, 'yes');
    else localStorage.removeItem(WAITING);
  } catch {
    // Storage is blocked. The change is still sent now, just not remembered if that fails.
  }
}

function isWaiting() {
  try {
    return localStorage.getItem(WAITING) !== null;
  } catch {
    return false;
  }
}

/** "Abdul Hafeez Ahmed" is too long to sit beside a clock. The first name is not. */
export const shortName = (fullName: string) => fullName.trim().split(/\s+/)[0].slice(0, LONGEST);

const present = (): Profile => {
  const { name, favourite } = useSettings.getState();
  return { name: name.trim().slice(0, LONGEST), favourite };
};

async function send(owner: string, getClient: GetClient, profile: Profile) {
  const { error } = await (await getClient()).from('profiles').upsert({ id: owner, ...profile });
  if (error) throw new Error(error.message);
  markWaiting(false);
}

/** The account's name and piece win over this browser's, unless they were changed here and never sent. */
export async function openProfile(owner: string, getClient: GetClient, fullName: string): Promise<void> {
  if (isWaiting()) return send(owner, getClient, present());
  const client = await getClient();
  const [saved] = need(await client.from('profiles').select('name,favourite').eq('id', owner).limit(1)) as Profile[];
  if (saved) {
    useSettings.getState().change(saved);
    return;
  }
  const first = present();
  const profile = { ...first, name: first.name || shortName(fullName) };
  await send(owner, getClient, profile);
  useSettings.getState().change(profile);
}

/** Sends the name and piece whenever they change, once the typing stops. Returns a way to stop. */
export function keepProfile(owner: string, getClient: GetClient): () => void {
  let timer = 0;
  const unsubscribe = useSettings.subscribe((now, before) => {
    if (now.name === before.name && now.favourite === before.favourite) return;
    markWaiting(true);
    window.clearTimeout(timer);
    timer = window.setTimeout(() => send(owner, getClient, present()).catch(() => {}), PAUSE);
  });
  return () => {
    unsubscribe();
    window.clearTimeout(timer);
  };
}

/** So that whoever uses this browser next starts without somebody else's name. */
export function forgetProfile() {
  markWaiting(false);
  useSettings.getState().change({ name: '', favourite: 'n' });
}

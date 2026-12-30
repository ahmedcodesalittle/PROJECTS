'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { allGames } from '@/features/game/savedGames';
import { pgnOf } from '@/features/review/pgn';
import { useSettings, useSettled } from '@/features/settings/settings';
import { useOwner } from '@/lib/owner';
import { Button } from '@/ui/Button';
import { ImportOffer } from './ImportOffer';
import { type Saving, changePassword, closeAccount, gamesLeftBehind, signOut, sync, useAccount } from './account';
import { signInPath } from './paths';

const SAVING: Record<Saving, string> = {
  saved: 'Your games are saved to your account.',
  saving: 'Saving your games.',
  unreachable: 'The server can’t be reached. New games are kept in this browser, and sent when it’s back.',
  unready:
    'You’re signed in, but the database has no tables yet. Run the file in supabase/migrations in the Supabase SQL Editor, then try again.',
};

export function AccountSettings() {
  const member = useOwner() !== null;
  if (!useSettled()) return null;
  return (
    <>
      <h2>Account</h2>
      {member ? <Member /> : <Guest />}
    </>
  );
}

function Guest() {
  return (
    <>
      <p className="max-w-120">
        You’re playing as a guest. Your games are kept in this browser only. An account keeps them on every device you use,
        and lets you play Biscuit.
      </p>
      <Link href={signInPath('/settings/account')} className="button button-filled self-start">
        Sign in
      </Link>
    </>
  );
}

function Member() {
  const { email, hasPassword, saving } = useAccount();
  const troubled = saving === 'unreachable' || saving === 'unready';
  return (
    <>
      <div className="flex max-w-120 flex-col items-start gap-2">
        {email && (
          <p>
            Signed in as <span className="font-medium break-all">{email}</span>
          </p>
        )}
        <p role="status" className={troubled ? '' : 'text-muted'}>
          {SAVING[saving]}
        </p>
        {troubled && <Button onClick={() => sync()}>Try again</Button>}
      </div>
      <ImportOffer always />
      {hasPassword && <NewPassword />}
      <SignOut />
      <CloseAccount />
    </>
  );
}

function NewPassword() {
  const [outcome, setOutcome] = useState<'' | 'changed' | 'failed'>('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await changePassword(String(new FormData(form).get('password')));
      form.reset();
      setOutcome('changed');
    } catch {
      setOutcome('failed');
    }
  }
  return (
    <form className="flex max-w-80 flex-col items-start gap-2" onSubmit={submit}>
      <label className="flex w-full flex-col gap-1">
        <span className="font-medium">New password</span>
        <input className="field" type="password" name="password" autoComplete="new-password" minLength={8} required />
      </label>
      {outcome === 'changed' && <p role="status">Your password has been changed.</p>}
      {outcome === 'failed' && <p role="alert">That password wasn’t accepted. Try a longer one.</p>}
      <Button type="submit">Change password</Button>
    </form>
  );
}

function SignOut() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(0);
  const [failed, setFailed] = useState(false);

  async function leave(everywhere: boolean, regardless = false) {
    setBusy(true);
    setFailed(false);
    try {
      const behind = regardless ? 0 : await gamesLeftBehind();
      if (behind > 0) return setLeft(behind);
      await signOut(everywhere);
      router.push('/');
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (left > 0) {
    return (
      <section className="offer" aria-label="Sign out">
        <p>
          {left === 1 ? 'One game hasn’t' : `${left} games haven’t`} reached your account yet. If you sign out now,{' '}
          {left === 1 ? 'it stays' : 'they stay'} hidden in this browser until you sign in here again.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => leave(false, true)} disabled={busy}>
            Sign out anyway
          </Button>
          <Button look="plain" onClick={() => setLeft(0)}>
            Stay signed in
          </Button>
        </div>
      </section>
    );
  }
  return (
    <section className="flex max-w-120 flex-col items-start gap-2">
      <h3 className="font-medium">Sign out</h3>
      <p className="text-muted">Your games leave this browser, and are here again when you sign back in.</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => leave(false)} disabled={busy}>
          Sign out
        </Button>
        <Button onClick={() => leave(true)} disabled={busy}>
          Sign out everywhere
        </Button>
      </div>
      {failed && <p role="alert">The server didn’t answer, so your other devices are still signed in.</p>}
    </section>
  );
}

function download(name: string, text: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type: 'application/x-chess-pgn' }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

function CloseAccount() {
  const router = useRouter();
  const name = useSettings((settings) => settings.name.trim());
  const email = useAccount((account) => account.email);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState('');
  const [state, setState] = useState<'asking' | 'closing' | 'failed'>('asking');
  const [games, setGames] = useState<number | null>(null);
  const expected = name || email || 'close';

  async function saveGames() {
    const all = await allGames();
    setGames(all.length);
    if (all.length > 0) download('sideline-games.pgn', `${all.map(pgnOf).join('\n\n')}\n`);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState('closing');
    try {
      await closeAccount();
      router.push('/');
    } catch {
      setState('failed');
    }
  }

  if (!open) {
    return (
      <Button look="plain" className="self-start px-0 underline underline-offset-4" onClick={() => setOpen(true)}>
        Close my account
      </Button>
    );
  }
  return (
    <form className="offer" onSubmit={submit} aria-label="Close account">
      <h3 className="text-heading font-bold">Close your account</h3>
      <p>
        This deletes your login, your name, and every game, what-if and puzzle in your account, on all your devices. It can’t be
        undone.
      </p>
      <div className="flex flex-col items-start gap-1">
        <Button onClick={saveGames}>Download all my games first</Button>
        <p className="text-muted" role="status">
          {games === null
            ? 'One file that any chess program can open. What-ifs and puzzles aren’t in it.'
            : games === 0
              ? 'There are no games to download.'
              : `${games === 1 ? 'One game' : `${games} games`} downloaded.`}
        </p>
      </div>
      <label className="flex max-w-80 flex-col gap-1">
        <span>
          Type <span className="font-medium break-all">{expected}</span> to confirm
        </span>
        <input className="field" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" />
      </label>
      {state === 'failed' && <p role="alert">Your account is still open. The server didn’t answer, so please try again.</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" className="button-alarm" disabled={typed.trim() !== expected || state === 'closing'}>
          {state === 'closing' ? 'Closing' : 'Close my account'}
        </Button>
        <Button look="plain" onClick={() => setOpen(false)}>
          Keep it
        </Button>
      </div>
    </form>
  );
}

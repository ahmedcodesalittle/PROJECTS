'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Portrait } from '@/features/bots/Portrait';
import { useOwner } from '@/lib/owner';
import { EmailForm } from './EmailForm';
import { GoogleButton } from './GoogleButton';
import { signInWithGoogle } from './account';
import { ACCOUNTS_ON, EMAIL_ON } from './configured';

const PROBLEMS: Record<string, string> = {
  cancelled: 'You weren’t signed in, because Google was closed before it finished.',
  failed: 'Signing in didn’t work that time. Please try again.',
};

const UNREACHABLE = 'The sign-in server didn’t answer. Please try again in a moment. You can still play as a guest.';

export function SignInScreen({ next, problem }: { next: string; problem?: string }) {
  const router = useRouter();
  const member = useOwner() !== null;
  const [leaving, setLeaving] = useState(false);
  const [trouble, setTrouble] = useState(problem ? (PROBLEMS[problem] ?? PROBLEMS.failed) : '');

  useEffect(() => {
    if (member) router.replace(next);
  }, [member, next, router]);

  async function google() {
    setLeaving(true);
    setTrouble('');
    try {
      await signInWithGoogle(next);
    } catch {
      setTrouble(UNREACHABLE);
      setLeaving(false);
    }
  }

  if (member) return <main />;
  return (
    <main className="sign-in">
      <h1 className="text-title font-bold">Sign in</h1>
      <p>An account keeps your games, what-ifs and puzzles on every device you use.</p>
      {trouble && <p role="alert">{trouble}</p>}
      {ACCOUNTS_ON ? (
        <>
          <GoogleButton onClick={google} disabled={leaving} />
          {EMAIL_ON && <EmailForm next={next} onSignedIn={() => router.replace(next)} />}
        </>
      ) : (
        <p>Accounts aren’t set up on this copy of Sideline.</p>
      )}
      <Link href="/" className="text-link flex min-h-11 items-center">
        Play as a guest
      </Link>
      {ACCOUNTS_ON && (
        <figure className="sign-in-biscuit">
          <Portrait bot="biscuit" size={88} />
          <figcaption>
            <span className="font-story text-story">Is the horse the one that goes round corners?</span>
            <span className="block text-muted">Biscuit only plays people with an account.</span>
          </figcaption>
        </figure>
      )}
    </main>
  );
}

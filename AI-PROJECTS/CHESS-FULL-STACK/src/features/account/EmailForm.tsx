'use client';

import { type FormEvent, useState } from 'react';
import { Button } from '@/ui/Button';
import { createWithEmail, sendPasswordLink, signInWithEmail } from './account';

const SHORTEST = 8;

type Doing = 'signing-in' | 'creating' | 'forgotten';

const WORDS: Record<Doing, { button: string; busy: string }> = {
  'signing-in': { button: 'Sign in', busy: 'Signing in' },
  creating: { button: 'Create account', busy: 'Creating' },
  forgotten: { button: 'Send me a link', busy: 'Sending' },
};

const problemWith = (error: unknown): string => {
  const code = error instanceof Error && 'code' in error ? error.code : null;
  if (code === 'invalid_credentials') return 'That email and password don’t match.';
  if (code === 'user_already_exists') return 'There is already an account with that email. Sign in instead.';
  if (code === 'weak_password') return 'That password is too easy to guess. Try a longer one.';
  if (code === 'email_not_confirmed') return 'Open the link we emailed you first, then sign in.';
  return 'The server didn’t answer. Please try again in a moment.';
};

export function EmailForm({ next, onSignedIn }: { next: string; onSignedIn: () => void }) {
  const [doing, setDoing] = useState<Doing>('signing-in');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim();
    const password = String(form.get('password') ?? '');
    setBusy(true);
    setProblem('');
    setMessage('');
    try {
      if (doing === 'forgotten') {
        await sendPasswordLink(email);
        setMessage(`If ${email} has an account, a link is on its way.`);
      } else if (doing === 'creating' && !(await createWithEmail(email, password, next))) {
        setMessage(`Open the link we sent to ${email} to finish.`);
      } else {
        if (doing === 'signing-in') await signInWithEmail(email, password);
        onSignedIn();
      }
    } catch (error) {
      setProblem(problemWith(error));
    } finally {
      setBusy(false);
    }
  }

  function turnTo(other: Doing) {
    setDoing(other);
    setProblem('');
    setMessage('');
  }

  return (
    <form className="flex w-full flex-col gap-4" onSubmit={submit}>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Email</span>
        <input className="field" type="email" name="email" autoComplete="email" required />
      </label>
      {doing !== 'forgotten' && (
        <label className="flex flex-col gap-1">
          <span className="font-medium">Password</span>
          <input
            className="field"
            type="password"
            name="password"
            autoComplete={doing === 'creating' ? 'new-password' : 'current-password'}
            minLength={doing === 'creating' ? SHORTEST : undefined}
            required
          />
          {doing === 'creating' && <span className="text-muted">At least {SHORTEST} characters.</span>}
        </label>
      )}
      {problem && <p role="alert">{problem}</p>}
      {message && <p role="status">{message}</p>}
      <Button type="submit" disabled={busy}>
        {busy ? WORDS[doing].busy : WORDS[doing].button}
      </Button>
      <div className="flex flex-wrap gap-x-5">
        {doing !== 'signing-in' && (
          <Button look="plain" className="px-0" onClick={() => turnTo('signing-in')}>
            I have an account
          </Button>
        )}
        {doing !== 'creating' && (
          <Button look="plain" className="px-0" onClick={() => turnTo('creating')}>
            Create an account
          </Button>
        )}
        {doing !== 'forgotten' && (
          <Button look="plain" className="px-0" onClick={() => turnTo('forgotten')}>
            Forgot your password?
          </Button>
        )}
      </div>
    </form>
  );
}

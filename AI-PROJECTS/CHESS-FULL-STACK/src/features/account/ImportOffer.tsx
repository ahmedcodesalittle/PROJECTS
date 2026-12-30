'use client';

import { useEffect, useState } from 'react';
import { useOwner } from '@/lib/owner';
import { Button } from '@/ui/Button';
import { addGuestGames, useAccount } from './account';
import { countGuestGames } from './sync';

const declinedKey = (owner: string) => `sideline:kept-apart:${owner}`;

function hasDeclined(owner: string) {
  try {
    return localStorage.getItem(declinedKey(owner)) !== null;
  } catch {
    return false;
  }
}

/** Offers to add games played here before signing in. Turning it down only moves the offer to the account page. */
export function ImportOffer({ always = false }: { always?: boolean }) {
  const owner = useOwner();
  const { arrivals, justAdded } = useAccount();
  const [count, setCount] = useState(0);
  const [state, setState] = useState<'offered' | 'adding' | 'failed' | 'declined'>('offered');

  useEffect(() => {
    if (owner) countGuestGames().then(setCount, () => {});
  }, [owner, arrivals]);

  if (!owner || state === 'declined') return null;
  if (justAdded > 0) return <p role="status">{justAdded === 1 ? 'That game is' : 'Those games are'} in your account now.</p>;
  if (count === 0 || (!always && hasDeclined(owner))) return null;

  async function add() {
    setState('adding');
    try {
      await addGuestGames();
      setState('offered');
    } catch {
      setState('failed');
    }
  }

  function decline() {
    if (owner) {
      try {
        localStorage.setItem(declinedKey(owner), 'yes');
      } catch {
        // It will be offered again next time, which is no great harm.
      }
    }
    setState('declined');
  }

  return (
    <section className="offer" aria-label="Games from before you signed in">
      <p>
        {count === 1 ? 'There is a game' : `There are ${count} games`} in this browser from before you signed in. Add{' '}
        {count === 1 ? 'it' : 'them'} to your account?
      </p>
      {state === 'failed' && <p role="alert">That didn’t work. The games are still here, so please try again.</p>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={add} disabled={state === 'adding'}>
          {state === 'adding' ? 'Adding' : 'Add to my account'}
        </Button>
        {!always && (
          <Button look="plain" onClick={decline}>
            Not now
          </Button>
        )}
      </div>
    </section>
  );
}

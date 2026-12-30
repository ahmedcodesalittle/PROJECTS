'use client';

import type { Color } from 'chess.js';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ImportOffer } from '@/features/account/ImportOffer';
import { useAccount } from '@/features/account/account';
import { ACCOUNTS_ON } from '@/features/account/configured';
import { signInPath } from '@/features/account/paths';
import { Portrait } from '@/features/bots/Portrait';
import { BISCUIT, FULL_ROSTER, ROSTER, STRENGTHS } from '@/features/bots/roster';
import { countDue } from '@/features/puzzles/savedPuzzles';
import { useOwner } from '@/lib/owner';
import { Button } from '@/ui/Button';
import { Choices } from '@/ui/Choices';
import type { Minutes } from './clock';
import type { Game } from './game';
import { latestUnfinished } from './savedGames';
import type { Setup } from './setup';

const CLOCKS: { label: string; value: Minutes | null }[] = [
  { label: '5', value: 5 },
  { label: '10', value: 10 },
  { label: '30', value: 30 },
  { label: 'No clock', value: null },
];

const SIDES: { label: string; value: Setup['side'] }[] = [
  { label: 'White', value: 'w' },
  { label: 'Black', value: 'b' },
  { label: 'Either', value: 'either' },
];

type SetupPanelProps = {
  /** Who White is if nobody types a name. */
  whiteIs: string;
  setup: Setup;
  onChange: (setup: Setup) => void;
  onStart: () => void;
};

export function SetupPanel({ whiteIs, setup, onChange, onStart }: SetupPanelProps) {
  const [unfinished, setUnfinished] = useState<Game | null>(null);
  const [due, setDue] = useState(0);
  const change = (changes: Partial<Setup>) => onChange({ ...setup, ...changes });
  const alone = setup.against === 'character';
  const member = useOwner() !== null;
  const arrivals = useAccount((account) => account.arrivals);

  useEffect(() => {
    latestUnfinished().then(setUnfinished, () => {});
    countDue(Date.now()).then(setDue, () => {});
  }, [member, arrivals]);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        onStart();
      }}
    >
      <h1 className="text-title font-bold">Play</h1>

      <ImportOffer />
      {unfinished && <ContinueLink game={unfinished} />}
      {due > 0 && (
        <Link href="/puzzles" className="text-link self-start">
          {due === 1 ? 'One position to retry' : `${due} positions to retry`}
        </Link>
      )}

      <Choices
        legend="Opponent"
        hideLegend
        options={[
          { label: 'A character', value: 'character' },
          { label: 'Someone here', value: 'person' },
        ]}
        value={setup.against}
        onChange={(against) => change({ against })}
      />

      {alone ? (
        <>
          <fieldset className="roster">
            <legend className="sr-only">Character</legend>
            {(member ? FULL_ROSTER : ROSTER).map(({ id, name, tagline }) => (
              <label key={id}>
                <input
                  type="radio"
                  name="character"
                  className="sr-only"
                  checked={setup.bot === id}
                  onChange={() => change({ bot: id })}
                />
                <Portrait bot={id} size={44} />
                <span className="min-w-0">
                  <span className="block font-medium">{name}</span>
                  <span className="block text-small">{tagline}</span>
                </span>
              </label>
            ))}
            {ACCOUNTS_ON && !member && (
              <div className="roster-locked">
                <Portrait bot={BISCUIT.id} size={44} />
                <span className="min-w-0">
                  <span className="block font-medium">{BISCUIT.name}</span>
                  <span className="block text-small">Only plays people with an account.</span>
                </span>
                <Link href={signInPath('/')} className="text-link">
                  Sign in
                </Link>
              </div>
            )}
          </fieldset>
          {setup.bot !== 'biscuit' && (
            <Choices
              legend="Strength"
              options={STRENGTHS.map(({ id, label }) => ({ label, value: id }))}
              value={setup.strength}
              onChange={(strength) => change({ strength })}
            />
          )}
        </>
      ) : (
        <PlayerNames whiteIs={whiteIs} names={setup.names} onChange={(names) => change({ names })} />
      )}

      <Choices legend="Minutes each" options={CLOCKS} value={setup.minutes} onChange={(minutes) => change({ minutes })} />

      {alone ? (
        <Choices legend="Your side" options={SIDES} value={setup.side} onChange={(side) => change({ side })} />
      ) : (
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="tick"
            checked={setup.turnBoard}
            onChange={(event) => change({ turnBoard: event.target.checked })}
          />
          Turn the board after each move
        </label>
      )}

      <Button look="filled" type="submit" className="w-full">
        Start game
      </Button>
    </form>
  );
}

function ContinueLink({ game }: { game: Game }) {
  const { bot, names, moves } = game;
  return (
    <Link href={`/play/${game.id}`} className="continue">
      <span className="font-medium">
        {bot ? `Continue against ${names[bot.side]}` : `Continue ${names.w} against ${names.b}`}
      </span>
      <span className="text-muted">Move {Math.floor(moves.length / 2) + 1}</span>
    </Link>
  );
}

type PlayerNamesProps = { whiteIs: string; names: Setup['names']; onChange: (names: Setup['names']) => void };

function PlayerNames({ whiteIs, names, onChange }: PlayerNamesProps) {
  const sides: [Color, string][] = [
    ['w', 'White'],
    ['b', 'Black'],
  ];
  return (
    <div className="grid grid-cols-2 gap-3">
      {sides.map(([side, label]) => (
        <label key={side} className="flex flex-col gap-1">
          <span className="font-medium">{label}</span>
          <input
            className="field"
            value={names[side]}
            maxLength={20}
            placeholder={side === 'w' ? whiteIs : label}
            autoComplete="off"
            onChange={(event) => onChange({ ...names, [side]: event.target.value })}
          />
        </label>
      ))}
    </div>
  );
}

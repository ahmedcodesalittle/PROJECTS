'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/ui/Button';
import type { Minutes } from './clock';
import type { Game, GameOptions } from './game';
import { latestUnfinished } from './savedGames';

const CLOCKS: { label: string; minutes: Minutes | null }[] = [
  { label: '5', minutes: 5 },
  { label: '10', minutes: 10 },
  { label: '30', minutes: 30 },
  { label: 'No clock', minutes: null },
];

type SetupPanelProps = {
  options: GameOptions;
  onChange: (options: GameOptions) => void;
  onStart: () => void;
};

export function SetupPanel({ options, onChange, onStart }: SetupPanelProps) {
  const [unfinished, setUnfinished] = useState<Game | null>(null);

  useEffect(() => {
    latestUnfinished().then(setUnfinished, () => {});
  }, []);

  const rename = (side: 'w' | 'b', name: string) => onChange({ ...options, names: { ...options.names, [side]: name } });

  return (
    <form
      className="flex flex-col gap-8"
      onSubmit={(event) => {
        event.preventDefault();
        onStart();
      }}
    >
      {unfinished && (
        <Link href={`/play/${unfinished.id}`} className="continue">
          <span className="font-medium">
            Continue {unfinished.names.w} against {unfinished.names.b}
          </span>
          <span className="text-muted">Move {Math.floor(unfinished.moves.length / 2) + 1}</span>
        </Link>
      )}

      <div>
        <h1 className="text-title font-bold">Two players, one board</h1>
        <p className="mt-2 text-muted">Pass the device across the table, or let the board turn for you.</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1">
          <span className="font-medium">White</span>
          <input
            className="field"
            value={options.names.w}
            maxLength={20}
            placeholder="White"
            autoComplete="off"
            onChange={(event) => rename('w', event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-medium">Black</span>
          <input
            className="field"
            value={options.names.b}
            maxLength={20}
            placeholder="Black"
            autoComplete="off"
            onChange={(event) => rename('b', event.target.value)}
          />
        </label>
      </div>

      <fieldset>
        <legend className="mb-1 font-medium">Minutes each</legend>
        <div className="choices">
          {CLOCKS.map(({ label, minutes }) => (
            <label key={label}>
              <input
                type="radio"
                name="clock"
                className="sr-only"
                checked={options.minutes === minutes}
                onChange={() => onChange({ ...options, minutes })}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          className="tick"
          checked={options.turnBoard}
          onChange={(event) => onChange({ ...options, turnBoard: event.target.checked })}
        />
        Turn the board after each move
      </label>

      <div className="flex flex-col gap-3">
        <Button look="filled" type="submit" className="w-full">
          Start game
        </Button>
        <p className="text-small text-muted">Or just play White&apos;s first move on the board.</p>
      </div>
    </form>
  );
}

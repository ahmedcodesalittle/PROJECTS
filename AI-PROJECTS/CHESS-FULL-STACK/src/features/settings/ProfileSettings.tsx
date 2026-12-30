'use client';

import type { PieceSymbol } from 'chess.js';
import { useEffect, useState } from 'react';
import { useAccount } from '@/features/account/account';
import { FULL_ROSTER, ROSTER, botName } from '@/features/bots/roster';
import { allGames } from '@/features/game/savedGames';
import { PIECE_NAMES } from '@/features/game/wording';
import { type BotRecord, recordAgainst } from '@/features/history/summary';
import { useOwner } from '@/lib/owner';
import { PieceArt } from '@/ui/PieceArt';
import { useSettings, useSettled } from './settings';

const PIECES: PieceSymbol[] = ['k', 'q', 'r', 'b', 'n', 'p'];

export function ProfileSettings() {
  const { name, favourite, change } = useSettings();
  const [records, setRecords] = useState<BotRecord[] | null>(null);
  const settled = useSettled();
  const roster = useOwner() ? FULL_ROSTER : ROSTER;
  const arrivals = useAccount((account) => account.arrivals);

  useEffect(() => {
    allGames().then(
      (games) => setRecords(roster.map(({ id }) => recordAgainst(id, games))),
      () => {},
    );
  }, [roster, arrivals]);

  if (!settled) return null;
  return (
    <>
      <h2>Profile</h2>
      <label className="flex max-w-80 flex-col gap-1">
        <span className="font-medium">Name</span>
        <input
          className="field"
          value={name}
          maxLength={20}
          placeholder="You"
          autoComplete="nickname"
          onChange={(event) => change({ name: event.target.value })}
        />
        <span className="text-muted">Shown beside your clock, and used for White when two people play.</span>
      </label>

      <fieldset>
        <legend className="mb-2 font-medium">Your piece</legend>
        <div className="favourites">
          {PIECES.map((piece) => (
            <label key={piece} title={PIECE_NAMES[piece]}>
              <input
                type="radio"
                name="favourite"
                className="sr-only"
                aria-label={PIECE_NAMES[piece]}
                checked={favourite === piece}
                onChange={() => change({ favourite: piece })}
              />
              <PieceArt color="w" type={piece} />
            </label>
          ))}
        </div>
      </fieldset>

      {records && (
        <table className="record">
          <caption className="mb-2 text-left font-medium">Your record</caption>
          <thead>
            <tr>
              <th scope="col">Opponent</th>
              <th scope="col">Won</th>
              <th scope="col">Lost</th>
              <th scope="col">Drawn</th>
            </tr>
          </thead>
          <tbody>
            {records.map(({ bot, won, lost, drawn }) => (
              <tr key={bot}>
                <th scope="row">{botName(bot)}</th>
                <td>{won}</td>
                <td>{lost}</td>
                <td>{drawn}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}

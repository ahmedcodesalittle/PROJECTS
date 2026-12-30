import type { Color, Move } from 'chess.js';
import { useState } from 'react';
import { opponent } from '@/features/game/result';
import { Button } from '@/ui/Button';
import { VERDICTS, noteFor } from './notes';
import type { Reading } from './reading';
import { moveLabel } from './story';
import { voiceOf } from './voice';

type MoveNotesProps = {
  /** The whole line, from the first move of the game. */
  moves: Move[];
  /** The first move to write about, counted from 0. */
  since: number;
  names: Record<Color, string>;
  /** What the engine thinks after a number of moves, once it has looked. */
  readingAfter: (plies: number) => Reading | undefined;
  /** Off when the engine would not load, so no verdict is promised. */
  judging: boolean;
};

/** The last move of each side. Older ones wait behind a button, so the newest is never pushed off screen. */
const SHOWN = 2;

/** Notes on the moves just played, newest first. */
export function MoveNotes({ moves, since, names, readingAfter, judging }: MoveNotesProps) {
  const [all, setAll] = useState(false);
  const plies = Array.from({ length: moves.length - since }, (_, index) => moves.length - 1 - index);
  if (plies.length === 0) return null;

  return (
    <div className="flex flex-col items-start gap-2">
      <ol className="notes" aria-label="Move by move" aria-live="polite" aria-relevant="additions text">
        {plies.slice(0, all ? undefined : SHOWN).map((ply) => {
          const move = moves[ply];
          const { did, verdict, why } = noteFor(
            { move, mover: voiceOf(names[move.color]), other: voiceOf(names[opponent(move.color)]) },
            readingAfter(ply),
            readingAfter(ply + 1),
          );
          return (
            <li key={`${ply}-${move.san}`} data-verdict={verdict ?? undefined}>
              <p className="notes-move">
                <span className="font-bold">{moveLabel(ply, move.san)}</span>
                {(verdict || judging) && <span className="notes-verdict">{verdict ? VERDICTS[verdict] : 'Looking at it'}</span>}
              </p>
              <p>
                {did} {why}
              </p>
            </li>
          );
        })}
      </ol>
      {plies.length > SHOWN && (
        <Button look="plain" className="notes-more" aria-expanded={all} onClick={() => setAll((open) => !open)}>
          {all ? 'Show the last two' : `Show all ${plies.length} moves`}
        </Button>
      )}
    </div>
  );
}

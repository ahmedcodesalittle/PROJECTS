'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAccount } from '@/features/account/account';
import { BoardView } from '@/features/board/BoardView';
import { ViewSwitch } from '@/features/board/ViewSwitch';
import { type Turn, positionAfter } from '@/features/game/game';
import { moveLabel } from '@/features/review/story';
import { unlockSoundOnFirstTouch } from '@/lib/sound';
import { Button } from '@/ui/Button';
import { Notice } from '@/ui/Notice';
import { type Puzzle, afterAttempt, isDue, solves } from './puzzles';
import { allPuzzles, savePuzzles } from './savedPuzzles';

/** Long enough to see a wrong move on the board before it goes back. */
const TAKE_BACK = 800;

type Loaded = { queue: Puzzle[]; waiting: Puzzle | null; any: boolean };

export function PuzzleScreen() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [index, setIndex] = useState(0);
  const arrivals = useAccount((account) => account.arrivals);

  useEffect(() => {
    const now = Date.now();
    allPuzzles()
      .catch(() => [])
      .then((puzzles) => {
        const waiting = puzzles.find(({ streak, due }) => streak !== null && due > now) ?? null;
        const fresh = { queue: puzzles.filter((puzzle) => isDue(puzzle, now)), waiting, any: puzzles.length > 0 };
        // Puzzles arriving from another device must not swap the one being solved.
        setLoaded((current) => (current?.queue.length ? current : fresh));
      });
  }, [arrivals]);

  useEffect(() => unlockSoundOnFirstTouch(), []);

  if (!loaded) return <main />;

  const { queue, waiting, any } = loaded;
  const puzzle = queue[index];
  if (puzzle) {
    return <Attempt key={puzzle.id} puzzle={puzzle} left={queue.length - index} onNext={() => setIndex(index + 1)} />;
  }
  if (!any) {
    return (
      <Notice title="No puzzles yet" link={{ href: '/', label: 'Play a game' }}>
        They are made from your own mistakes. Play one of the characters, then open the game&apos;s story when it ends.
      </Notice>
    );
  }
  return (
    <Notice title={queue.length > 0 ? 'That is all for now' : 'Nothing to retry today'} link={{ href: '/', label: 'Play a game' }}>
      {waiting && queue.length === 0
        ? `The next one is ready on ${new Date(waiting.due).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}.`
        : 'Each one comes back after a longer wait until it sticks.'}
    </Notice>
  );
}

type Outcome = 'thinking' | 'wrong' | 'solved' | 'shown';

function Attempt({ puzzle, left, onNext }: { puzzle: Puzzle; left: number; onNext: () => void }) {
  const [tried, setTried] = useState<Turn | null>(null);
  const [outcome, setOutcome] = useState<Outcome>('thinking');
  const marked = useRef(false);
  const takeBack = useRef(0);

  const position = useMemo(() => positionAfter(tried ? [...puzzle.turns, tried] : puzzle.turns), [puzzle, tried]);
  const player = puzzle.turns.length % 2 ? 'b' : 'w';
  const over = outcome === 'solved' || outcome === 'shown';

  useEffect(() => {
    return () => window.clearTimeout(takeBack.current);
  }, []);

  /** Only the first answer counts towards the schedule. */
  function mark(solved: boolean) {
    if (marked.current) return;
    marked.current = true;
    savePuzzles([afterAttempt(puzzle, solved, Date.now())]).catch(() => {});
  }

  function answer(turn: Turn) {
    setTried(turn);
    if (solves(puzzle, turn)) {
      mark(true);
      setOutcome('solved');
      return;
    }
    mark(false);
    setOutcome('wrong');
    takeBack.current = window.setTimeout(() => setTried(null), TAKE_BACK);
  }

  function giveUp() {
    mark(false);
    setTried(puzzle.answer);
    setOutcome('shown');
  }

  const said = {
    thinking: `You played ${puzzle.played} here. Find something better.`,
    wrong: 'Not that one. Have another look.',
    solved: `Yes, ${puzzle.answerSan}. You will see this one again later, to make sure.`,
    shown: `It was ${puzzle.answerSan}. This one comes back tomorrow.`,
  }[outcome];

  return (
    <main className="table-layout">
      <div className="table-board">
        <BoardView position={position} facing={player} playable={!over && !tried} onTurn={answer} />
      </div>
      <div className="table-side flex flex-col items-start gap-5">
        <div>
          <h1 className="text-title font-bold">{left === 1 ? 'One position to retry' : `${left} positions to retry`}</h1>
          <p className="mt-1 text-muted">
            From your game against {puzzle.against}, move {moveLabel(puzzle.ply, '').replace(/[. ]+$/, '')}.{' '}
            {player === 'w' ? 'White' : 'Black'} to play.
          </p>
        </div>
        <p className="font-story text-story" aria-live="polite">
          {said}
        </p>
        <div className="flex flex-wrap gap-2">
          {over ? (
            <>
              <Button look="filled" onClick={onNext} autoFocus>
                {left > 1 ? 'Next position' : 'Finish'}
              </Button>
              <Link href={`/review/${puzzle.gameId}?from=${puzzle.ply}`} className="button button-outlined">
                See it in the game
              </Link>
            </>
          ) : (
            <Button disabled={Boolean(tried)} onClick={giveUp}>
              Show me
            </Button>
          )}
          <ViewSwitch />
        </div>
      </div>
    </main>
  );
}

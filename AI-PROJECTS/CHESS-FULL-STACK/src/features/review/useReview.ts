import { useCallback, useEffect, useRef, useState } from 'react';
import { useAccount } from '@/features/account/account';
import { fromUci } from '@/features/bots/choose';
import { decide } from '@/features/bots/decide';
import type { Game, Turn } from '@/features/game/game';
import { loadGame } from '@/features/game/savedGames';
import { puzzlesFrom } from '@/features/puzzles/puzzles';
import { allPuzzles, savePuzzles } from '@/features/puzzles/savedPuzzles';
import { type Engine, browserEngine } from '@/lib/engine';
import { seededRandom } from '@/lib/random';
import { read, replay } from './reading';
import { type Review, blankReview, loadReview, saveReview } from './review';
import { WORTH_A_HARD_LOOK, chancesAround, cost } from './turningPoints';

export type Stage = 'loading' | 'missing' | 'unfinished' | 'reading' | 'ready' | 'failed';
export type Replier = 'bot' | 'both' | 'engine';

/** Saved this often, so closing the page halfway loses little. */
const SAVE_EVERY = 10;

export function useReview(id: string) {
  const [game, setGame] = useState<Game | null>(null);
  const [review, setReview] = useState<Review>(() => blankReview(id));
  const [stage, setStage] = useState<Stage>('loading');
  const [puzzleCount, setPuzzleCount] = useState(0);
  const [attempt, setAttempt] = useState(0);
  // A game opened by its link on a new device is only here once the account has caught up.
  const lookAgain = useAccount((account) => (stage === 'missing' ? account.arrivals : 0));
  const latest = useRef(review);
  const engine = useRef<Engine | null>(null);
  const underway = useRef(new Set<string>());

  const change = useCallback((changes: Partial<Review>, save = true) => {
    latest.current = { ...latest.current, ...changes };
    setReview(latest.current);
    // A review can always be worked out again, so failing to save one is not worth interrupting for.
    if (save) saveReview(latest.current).catch(() => {});
  }, []);

  const getEngine = useCallback(() => (engine.current ??= browserEngine()), []);
  const dropEngine = useCallback(() => {
    engine.current?.close();
    engine.current = null;
  }, []);

  useEffect(() => {
    let current = true;

    async function open() {
      const saved = await loadGame(id).catch(() => undefined);
      if (!current) return;
      if (!saved) return setStage('missing');
      setGame(saved);
      if (!saved.result) return setStage('unfinished');

      latest.current = await loadReview(id).catch(() => blankReview(id));
      if (!current) return;
      setReview(latest.current);
      if (!latest.current.complete) await readThrough(saved);
      if (!current) return;
      const puzzles = await allPuzzles().catch(() => []);
      if (!current) return;
      setPuzzleCount(puzzles.filter(({ gameId }) => gameId === id).length);
      setStage('ready');
    }

    async function readThrough({ moves, ...rest }: Game) {
      setStage('reading');
      const readings = [...latest.current.readings];
      while (readings.length <= moves.length) {
        readings.push(await read(getEngine(), moves.slice(0, readings.length)));
        if (!current) return;
        change({ readings: [...readings] }, readings.length % SAVE_EVERY === 0);
      }

      const important = new Set(
        moves
          .map((_, ply) => chancesAround(readings, ply))
          .filter((point) => cost(point) >= WORTH_A_HARD_LOOK)
          .sort((a, b) => cost(b) - cost(a))
          .slice(0, 8)
          .flatMap(({ ply }) => [ply, ply + 1]),
      );
      for (const ply of important) {
        readings[ply] = await read(getEngine(), moves.slice(0, ply), 'hard');
        if (!current) return;
      }

      const finished = { moves, ...rest };
      const existing = await allPuzzles();
      await savePuzzles(puzzlesFrom(finished, readings, existing, Date.now()));
      if (current) change({ readings: [...readings], complete: true });
    }

    open().catch(() => {
      dropEngine();
      if (current) setStage('failed');
    });
    return () => {
      current = false;
      dropEngine();
    };
  }, [id, attempt, lookAgain, change, getEngine, dropEngine]);

  /** Reads a position in a what-if, once. It also serves for the move it leaves from, if the story is not there yet. */
  const readBranch = useCallback(
    async (node: string, turns: Turn[]) => {
      if (latest.current.branchReadings[node] || underway.current.has(node)) return;
      underway.current.add(node);
      const reading = await read(getEngine(), turns, 'steady').catch(() => null);
      underway.current.delete(node);
      if (reading) change({ branchReadings: { ...latest.current.branchReadings, [node]: reading } });
    },
    [change, getEngine],
  );

  const replyTo = useCallback(
    async (turns: Turn[], who: Exclude<Replier, 'both'>): Promise<Turn | null> => {
      const chess = replay(turns);
      if (chess.isGameOver() || !game) return null;
      if (who === 'bot' && game.bot) {
        const { id: bot, strength } = game.bot;
        const random = seededRandom(`${game.id}:${turns.length}:what-if`);
        return (await decide(getEngine(), { bot, strength, chess, turns, clock: null, random })).turn;
      }
      const { line } = await read(getEngine(), turns, 'hard');
      return line[0] ? fromUci(line[0]) : null;
    },
    [game, getEngine],
  );

  return { game, review, stage, puzzleCount, change, readBranch, replyTo, retry: () => setAttempt((count) => count + 1) };
}

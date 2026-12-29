import { Chess, type Move } from 'chess.js';
import { fromUci, toUci } from '@/features/bots/choose';
import type { Turn } from '@/features/game/game';
import { type Engine, MATE } from '@/lib/engine';

/** What the engine sees in one position, always for the side to move. */
export type Reading = {
  score: number;
  /** Best play from here, in engine notation. */
  line: string[];
  /** Score of the second-best move, or null when there is only one. */
  second: number | null;
};

const GLANCE = { nodes: 40_000, longest: 900 };
const HARD_LOOK = { nodes: 450_000, longest: 2500 };

/** Chance of winning, 0 to 100, for the side the score belongs to. */
export const winChance = (score: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * score)) - 1);

/** Moves to mate, or null when there is none to be had. */
export const mateIn = (score: number) => (score > MATE - 500 ? MATE - score : null);

function finished(chess: Chess): Reading | null {
  if (chess.isCheckmate()) return { score: -MATE, line: [], second: null };
  if (chess.isGameOver()) return { score: 0, line: [], second: null };
  return null;
}

export function replay(turns: Turn[]): Chess {
  const chess = new Chess();
  turns.forEach((turn) => chess.move(turn));
  return chess;
}

export async function read(engine: Engine, turns: Turn[], hard = false): Promise<Reading> {
  const over = finished(replay(turns));
  if (over) return over;
  const [best, second] = await engine.search({
    moves: turns.map(toUci),
    candidates: 2,
    ...(hard ? HARD_LOOK : GLANCE),
  });
  if (!best) throw new Error('The chess engine had nothing to say');
  return { score: best.score, line: best.line, second: second?.score ?? null };
}

/** Plays an engine line out on a copy, stopping early if it ever stops making sense. */
export function follow(fen: string, line: string[], most: number): Move[] {
  const chess = new Chess(fen);
  const moves: Move[] = [];
  for (const step of line.slice(0, most)) {
    try {
      moves.push(chess.move(fromUci(step)));
    } catch {
      break;
    }
  }
  return moves;
}

import { Chess } from 'chess.js';
import { fromUci, toUci } from '@/features/bots/choose';
import type { Game, Turn } from '@/features/game/game';
import { opponent } from '@/features/game/result';
import { type Reading, follow } from '@/features/review/reading';
import { chancesAround, cost } from '@/features/review/turningPoints';

const DAY = 24 * 60 * 60 * 1000;

/** Days until the next try after each correct answer in a row. Getting past the last one retires the puzzle. */
export const GAPS = [1, 3, 7, 21];

const WORTH_RETRYING = 15;
const CLEARLY_BEST = 100;

export type Puzzle = {
  id: string;
  gameId: string;
  ply: number;
  /** The game up to this position. */
  turns: Turn[];
  against: string;
  played: string;
  answer: Turn;
  answerSan: string;
  /** Correct answers in a row, or null once retired. */
  streak: number | null;
  due: number;
};

const positionKey = (fen: string) => fen.split(' ').slice(0, 4).join(' ');

function fenAfter(turns: Turn[]): string {
  const chess = new Chess();
  turns.forEach((turn) => chess.move(turn));
  return chess.fen();
}

/** The player's own costly mistakes, kept only where one move was clearly right. */
export function puzzlesFrom(game: Game, readings: Reading[], existing: Puzzle[], now: number): Puzzle[] {
  if (!game.bot) return [];
  const player = opponent(game.bot.side);
  const seen = new Set(existing.map(({ turns }) => positionKey(fenAfter(turns))));
  const chess = new Chess();
  const found: Puzzle[] = [];

  game.moves.forEach((turn, ply) => {
    const fen = chess.fen();
    const move = chess.move(turn);
    const { score, second, line } = readings[ply];
    const clear = second !== null && score - second >= CLEARLY_BEST;
    if (move.color !== player || !clear || cost(chancesAround(readings, ply)) < WORTH_RETRYING) return;

    const [answer] = follow(fen, line, 1);
    const last = found.at(-1);
    const sameIdea = last && ply - last.ply <= 4 && toUci(last.answer) === line[0];
    if (!answer || toUci(answer) === toUci(turn) || sameIdea || seen.has(positionKey(fen))) return;

    seen.add(positionKey(fen));
    found.push({
      id: `${game.id}-${ply}`,
      gameId: game.id,
      ply,
      turns: game.moves.slice(0, ply),
      against: game.names[game.bot?.side ?? 'b'],
      played: move.san,
      answer: fromUci(line[0]),
      answerSan: answer.san,
      streak: 0,
      due: now,
    });
  });
  return found;
}

/** Any checkmate is as good as the one the engine had in mind. */
export function solves(puzzle: Puzzle, turn: Turn): boolean {
  if (toUci(turn) === toUci(puzzle.answer)) return true;
  const chess = new Chess(fenAfter(puzzle.turns));
  chess.move(turn);
  return chess.isCheckmate();
}

export function afterAttempt(puzzle: Puzzle, solved: boolean, now: number): Puzzle {
  if (puzzle.streak === null) return puzzle;
  if (!solved) return { ...puzzle, streak: 0, due: now + GAPS[0] * DAY };
  if (puzzle.streak >= GAPS.length) return { ...puzzle, streak: null };
  return { ...puzzle, streak: puzzle.streak + 1, due: now + GAPS[puzzle.streak] * DAY };
}

export const isDue = (puzzle: Puzzle, now: number) => puzzle.streak !== null && puzzle.due <= now;

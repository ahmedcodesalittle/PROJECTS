import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import type { Game } from '@/features/game/game';
import type { Reading } from '@/features/review/reading';
import { type Puzzle, afterAttempt, isDue, puzzlesFrom, solves } from './puzzles';

const NOW = Date.UTC(2026, 11, 29);
const DAY = 86_400_000;

/** Black walks into scholar's mate. Whoever the player is, only their own mistakes should count. */
const chess = new Chess();
const moves = ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#'].map((san) => {
  const { from, to, promotion } = chess.move(san);
  return { from, to, promotion };
});
const gameWhere = (botSide: 'w' | 'b') =>
  ({
    id: 'g',
    moves,
    names: botSide === 'w' ? { w: 'Viktor', b: 'You' } : { w: 'You', b: 'Viktor' },
    bot: { id: 'viktor', strength: 'normal', side: botSide },
  }) as Game;

const level: Reading = { score: 0, line: [], second: 0 };
const readings: Reading[] = moves.map(() => level).concat(level);
readings[5] = { score: 0, line: ['g7g6'], second: -400 };
readings[6] = { score: 9999, line: ['h5f7'], second: 200 };
readings[7] = { score: -10_000, line: [], second: null };

const [puzzle] = puzzlesFrom(gameWhere('w'), readings, [], NOW);

describe('making puzzles', () => {
  it('uses the player’s own mistake', () => {
    expect(puzzle).toMatchObject({ id: 'g-5', played: 'Nf6', answerSan: 'g6', against: 'Viktor', due: NOW });
    expect(puzzlesFrom(gameWhere('b'), readings, [], NOW)).toEqual([]);
    expect(puzzlesFrom({ ...gameWhere('w'), bot: null }, readings, [], NOW)).toEqual([]);
  });

  it('needs one clearly best answer', () => {
    const vague = readings.with(5, { ...readings[5], second: -60 });
    expect(puzzlesFrom(gameWhere('w'), vague, [], NOW)).toEqual([]);
  });

  it('skips a position that is already a puzzle', () => {
    expect(puzzlesFrom({ ...gameWhere('w'), id: 'other' }, readings, [puzzle], NOW)).toEqual([]);
  });
});

describe('solving', () => {
  it('accepts the answer, and nothing worse', () => {
    expect(solves(puzzle, { from: 'g7', to: 'g6' })).toBe(true);
    expect(solves(puzzle, { from: 'a7', to: 'a6' })).toBe(false);
  });

  it('accepts any checkmate', () => {
    const mating = { ...puzzle, turns: moves.slice(0, 6), answer: { from: 'c4', to: 'f7' } } as Puzzle;
    expect(solves(mating, { from: 'h5', to: 'f7' })).toBe(true);
  });
});

describe('spacing', () => {
  it('waits 1, 3, 7 and 21 days, then retires', () => {
    let current = puzzle;
    for (const days of [1, 3, 7, 21]) {
      const before = current.due;
      current = afterAttempt(current, true, before);
      expect(current.due - before).toBe(days * DAY);
      expect(isDue(current, current.due - 1)).toBe(false);
      expect(isDue(current, current.due)).toBe(true);
    }
    current = afterAttempt(current, true, current.due);
    expect(current.streak).toBeNull();
    expect(isDue(current, current.due + 900 * DAY)).toBe(false);
  });

  it('goes back to one day after a wrong answer', () => {
    const later = afterAttempt(afterAttempt(afterAttempt(puzzle, true, NOW), true, NOW), false, NOW);
    expect(later).toMatchObject({ streak: 0, due: NOW + DAY });
    expect(afterAttempt(later, true, later.due).due - later.due).toBe(DAY);
  });
});

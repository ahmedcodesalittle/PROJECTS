import type { Color, Move } from 'chess.js';
import { toUci } from '@/features/bots/choose';
import { opponent } from '@/features/game/result';
import { type Reading, follow } from './reading';
import { reasonFor } from './reasons';
import { TURNING, type TurningPoint, chancesAround, cost, turningPoints } from './turningPoints';
import { sentence, voiceOf } from './voice';

export type Passage = TurningPoint & {
  heading: string;
  text: string;
  /** The better move, in chess notation. */
  better: string | null;
};

export type Story = { opening: string; passages: Passage[] };

export const moveLabel = (ply: number, san: string) => `${Math.floor(ply / 2) + 1}${ply % 2 ? '...' : '.'} ${san}`;

export function keptThings(chance: number, who: string): string {
  if (chance >= 70) return `kept ${who} well ahead`;
  if (chance >= 56) return `kept ${who} ahead`;
  if (chance >= 44) return 'kept things level';
  if (chance >= 28) return `kept ${who} in the game`;
  return 'would have held out longer';
}

/** Whether the other side made the most of it. Says nothing when the answer is somewhere in between. */
function whatFollowed(moves: Move[], readings: Reading[], ply: number, other: string): string {
  const reply = moves[ply + 1];
  if (!reply) return '';
  if (toUci(reply) === readings[ply + 1].line[0]) return sentence(`${other} found the best reply`);
  if (cost(chancesAround(readings, ply + 1)) >= TURNING) return sentence(`${other} missed the chance`);
  return '';
}

export function passageFor(point: TurningPoint, moves: Move[], readings: Reading[], names: Record<Color, string>): Passage {
  const move = moves[point.ply];
  const mover = voiceOf(names[move.color]);
  const other = voiceOf(names[opponent(move.color)]);
  const before = readings[point.ply];
  const [best] = follow(move.before, before.line, 1);
  const better = best && toUci(best) !== toUci(move) ? best.san : null;

  const reason = reasonFor({ move, before, after: readings[point.ply + 1], mover, other });
  const alreadyNamed = reason?.name === 'missedMate' || reason?.name === 'missesMaterial';
  const sentences = [
    reason?.text ??
      sentence(`${mover.possessive} chances fell from ${Math.round(point.before)}% to ${Math.round(point.after)}% here`),
    better && !alreadyNamed ? `${better} ${keptThings(point.before, mover.object)}.` : '',
    whatFollowed(moves, readings, point.ply, other.subject),
  ];

  return {
    ...point,
    heading: `Move ${moveLabel(point.ply, move.san)}`,
    text: sentences.filter(Boolean).join(' '),
    better,
  };
}

const COUNTS = ['', 'One moment', 'Two moments', 'Three moments'];

export function tellStory(moves: Move[], readings: Reading[], names: Record<Color, string>): Story {
  const passages = turningPoints(readings).map((point) => passageFor(point, moves, readings, names));
  if (passages.length > 0) return { opening: `${COUNTS[passages.length]} decided this game.`, passages };
  return {
    opening:
      moves.length < 8
        ? 'The game ended before there was much to tell.'
        : 'No single move decided this game. It was won and lost a little at a time.',
    passages: [],
  };
}

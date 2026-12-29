import type { Reading } from './reading';
import { winChance } from './reading';

export type TurningPoint = {
  /** Index of the move in the game, from 0. */
  ply: number;
  /** Winning chances of whoever moved, before and after. */
  before: number;
  after: number;
};

export const TURNING = 10;

/** A little lower, so a first glance that was slightly off still gets checked. */
export const WORTH_A_HARD_LOOK = 7;
const MOST = 3;

/** One exchange is one event, however many of its moves went wrong. */
const SAME_EXCHANGE = 2;

export function chancesAround(readings: Reading[], ply: number): TurningPoint {
  return { ply, before: winChance(readings[ply].score), after: 100 - winChance(readings[ply + 1].score) };
}

export const cost = ({ before, after }: TurningPoint) => before - after;

export function turningPoints(readings: Reading[]): TurningPoint[] {
  const chosen: TurningPoint[] = [];
  const costly = readings
    .slice(1)
    .map((_, ply) => chancesAround(readings, ply))
    .filter((point) => cost(point) >= TURNING)
    .sort((a, b) => cost(b) - cost(a) || a.ply - b.ply);

  for (const point of costly) {
    if (chosen.length === MOST) break;
    if (chosen.every(({ ply }) => Math.abs(ply - point.ply) > SAME_EXCHANGE)) chosen.push(point);
  }
  return chosen.sort((a, b) => a.ply - b.ply);
}

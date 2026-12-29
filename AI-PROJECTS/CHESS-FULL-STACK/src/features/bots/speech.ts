import type { Color, Move } from 'chess.js';
import type { Spoken } from '@/features/game/game';
import { WORTH } from '@/features/game/pieces';
import type { Result } from '@/features/game/result';
import { type Random, oneOf } from '@/lib/random';
import { adeyemi } from './lines/adeyemi';
import { biscuit } from './lines/biscuit';
import { dev } from './lines/dev';
import { ines } from './lines/ines';
import type { Lines, Moment } from './lines/lines';
import { marguerite } from './lines/marguerite';
import { viktor } from './lines/viktor';
import type { BotId, Strength } from './roster';

export const LINES: Record<BotId, Lines> = { viktor, ines, adeyemi, dev, marguerite, biscuit };

/** Four full moves of quiet between remarks, unless something big happens. */
const QUIET_PLIES = 8;
const LOW_TIME = 30_000;

export type Remark = { moment: Moment; big: boolean };

type Scene = {
  moves: Move[];
  bot: Color;
  inCheck: boolean;
  result: Result | null;
  timeLeft: number | null;
};

/** What the move just played gives the bot to talk about, most important first. */
export function remarkOnMove({ moves, bot, inCheck, result, timeLeft }: Scene): Remark | null {
  if (result) return { moment: !result.winner ? 'draws' : result.winner === bot ? 'wins' : 'loses', big: true };
  const move = moves.at(-1);
  if (!move) return { moment: 'greeting', big: true };

  const byBot = move.color === bot;
  const taken = move.captured ? WORTH[move.captured] : 0;
  // Taking back is a trade, and nobody boasts about a trade.
  const before = moves.at(-2);
  const tookBack = before?.captured !== undefined && before.to === move.to && taken - WORTH[before.captured] <= 1;

  if (timeLeft !== null && timeLeft < LOW_TIME) return { moment: 'lowTime', big: true };
  if (taken >= 3 && !tookBack) return { moment: byBot ? 'winsMaterial' : 'losesMaterial', big: taken >= 9 };
  if (inCheck) return { moment: byBot ? 'givesCheck' : 'receivesCheck', big: false };
  if (byBot && moves.length >= 5 && moves.length <= 12) return { moment: 'opening', big: false };
  return null;
}

/** Compares what the bot expected with what it sees after the player's move. */
export function remarkOnSwing(expected: number, now: number, strength: Strength): Remark | null {
  // A shallow search changes its mind a lot, so Relaxed needs a bigger surprise before it comments.
  const surprise = strength === 'relaxed' ? 300 : 130;
  if (Math.abs(expected) > 900) return null;
  if (now - expected >= surprise) return { moment: 'mistake', big: false };
  if (expected - now >= surprise) return { moment: 'strongMove', big: false };
  return null;
}

const ONCE: Moment[] = ['greeting', 'opening', 'lowTime'];

export function lineFor(bot: BotId, { moment, big }: Remark, said: Spoken[], ply: number, random: Random): string | null {
  const last = said.at(-1);
  if (!big && last && ply - last.ply < QUIET_PLIES) return null;
  const lines = LINES[bot][moment];
  if (ONCE.includes(moment) && said.some(({ text }) => lines.includes(text))) return null;
  const unused = lines.filter((line) => !said.some(({ text }) => text === line));
  return unused.length > 0 ? oneOf(unused, random) : null;
}

export function willAcceptDraw(score: number | null, move: number): boolean {
  if (score === null || move < 10) return false;
  return score <= -80 || (move > 30 && Math.abs(score) < 40);
}

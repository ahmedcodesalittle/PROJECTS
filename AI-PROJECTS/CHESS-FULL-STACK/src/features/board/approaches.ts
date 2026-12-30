import type { PieceSymbol } from 'chess.js';
import type { Theme } from '@/features/settings/look';
import { playSound } from '@/lib/sound';
import { MANNERS } from './manners';

/** How each kind of piece moves, whether it is drawn flat or in the round. */

const STRIKE = 'cubic-bezier(.5, .05, .8, .6)';
export const FADE = 120;
export const HURRIED = 160;

type Approach = { duration: number; contact: number; lift: number; bend: number };

export const QUIET: Record<PieceSymbol, Approach> = {
  p: { duration: 200, contact: 0.7, lift: 5, bend: 0 },
  n: { duration: 220, contact: 0.7, lift: 34, bend: 0 },
  b: { duration: 210, contact: 0.7, lift: 7, bend: 0 },
  r: { duration: 210, contact: 0.7, lift: 7, bend: 0 },
  q: { duration: 215, contact: 0.7, lift: 7, bend: 0 },
  k: { duration: 220, contact: 0.7, lift: 5, bend: 0 },
};

/** Each attacker has its own way in. `contact` is how far through the approach it reaches the victim. */
export const CAPTURING: Record<PieceSymbol, Approach & { easing: string }> = {
  p: { duration: 230, easing: 'cubic-bezier(.3, 0, .2, 1)', contact: 0.35, lift: 0, bend: 0 },
  n: { duration: 330, easing: 'cubic-bezier(.35, .1, .7, .8)', contact: 0.86, lift: 62, bend: 0 },
  b: { duration: 190, easing: STRIKE, contact: 0.74, lift: 0, bend: 0.06 },
  r: { duration: 230, easing: STRIKE, contact: 0.82, lift: 0, bend: 0 },
  q: { duration: 310, easing: 'cubic-bezier(.45, .05, .4, 1)', contact: 0.6, lift: 8, bend: 0.22 },
  k: { duration: 420, easing: 'cubic-bezier(.45, 0, .25, 1)', contact: 0.55, lift: 9, bend: 0 },
};

type MoveSound = { theme: Theme; check: boolean; taking: boolean; landing: number };

/** Times the recording so that its knock falls on the landing. */
export function playMoveSound({ theme, check, taking, landing }: MoveSound) {
  const { moveSound, knock } = MANNERS[theme];
  playSound(`${theme}-${check ? 'check' : 'move'}`, {
    delay: check || moveSound.with === 'landing' ? landing - knock : 0,
    rate: check ? 1 : taking ? 0.86 * moveSound.rate : moveSound.rate,
    gain: taking && !check ? 1.25 : 1,
  });
}

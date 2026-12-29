import type { Color, Move, PieceSymbol, Square } from 'chess.js';
import type { Position } from '@/features/game/game';
import { castlingRook } from '@/features/game/pieces';
import { type Theme, themeAround } from '@/features/settings/look';
import { type Scene, prefersReducedMotion } from '@/lib/animation';
import { playSound } from '@/lib/sound';
import type { Manner, Parts } from './manners/manner';
import { paper } from './manners/paper';
import { stone } from './manners/stone';
import { wood } from './manners/wood';
import { type Seat, seatOf, seatTransform } from './squares';

const MANNERS: Record<Theme, Manner> = { wood, paper, stone };

const SETTLE = 'cubic-bezier(.2, .7, .2, 1)';
const STRIKE = 'cubic-bezier(.5, .05, .8, .6)';
const FADE = 120;
const HURRIED = 160;

type Approach = { duration: number; contact: number; lift: number; bend: number };

const QUIET: Record<PieceSymbol, Approach> = {
  p: { duration: 200, contact: 0.7, lift: 5, bend: 0 },
  n: { duration: 220, contact: 0.7, lift: 34, bend: 0 },
  b: { duration: 210, contact: 0.7, lift: 7, bend: 0 },
  r: { duration: 210, contact: 0.7, lift: 7, bend: 0 },
  q: { duration: 215, contact: 0.7, lift: 7, bend: 0 },
  k: { duration: 220, contact: 0.7, lift: 5, bend: 0 },
};

/** Each attacker has its own way in. `contact` is how far through the approach it reaches the victim. */
const CAPTURING: Record<PieceSymbol, Approach & { easing: string }> = {
  p: { duration: 230, easing: 'cubic-bezier(.3, 0, .2, 1)', contact: 0.35, lift: 0, bend: 0 },
  n: { duration: 330, easing: 'cubic-bezier(.35, .1, .7, .8)', contact: 0.86, lift: 62, bend: 0 },
  b: { duration: 190, easing: STRIKE, contact: 0.74, lift: 0, bend: 0.06 },
  r: { duration: 230, easing: STRIKE, contact: 0.82, lift: 0, bend: 0 },
  q: { duration: 310, easing: 'cubic-bezier(.45, .05, .4, 1)', contact: 0.6, lift: 8, bend: 0.22 },
  k: { duration: 420, easing: 'cubic-bezier(.45, 0, .25, 1)', contact: 0.55, lift: 9, bend: 0 },
};

const STEPS = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];

function travel(from: Seat, to: Seat, bend: number): Keyframe[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return STEPS.map((t) => {
    const swing = Math.sin(Math.PI * t) * bend;
    return { transform: seatTransform({ x: from.x + dx * t - dy * swing, y: from.y + dy * t + dx * swing }) };
  });
}

function raise(height: number, lean = 0): Keyframe[] {
  return STEPS.map((t) => {
    const up = Math.sin(Math.PI * t);
    return { transform: `translateY(${-height * up}%) scale(${1 + 0.05 * up}) rotate(${lean * up}deg)` };
  });
}

function shadowUnder(height: number): Keyframe[] {
  return STEPS.map((t) => {
    const up = Math.sin(Math.PI * t);
    return {
      transform: `translate(${height * 0.12 * up}%, ${height * 0.2 * up}%) scale(${1 - height * 0.002 * up})`,
      opacity: 1 - (height / 100) * up,
    };
  });
}

function partsOf(board: Element, id: string): Parts | null {
  const seat = board.querySelector(`[data-piece="${id}"]`);
  const body = seat?.querySelector('[data-part="body"]');
  return seat && body ? { seat, body, shadow: seat.querySelector('[data-part="shadow"]') } : null;
}

const idOn = (position: Position, square: Square) =>
  position.pieces.find((piece) => piece.square === square)?.id ?? '';

type MoveScene = {
  scene: Scene;
  board: Element;
  position: Position;
  move: Move;
  facing: Color;
  /** The player already carried the piece there by hand. */
  dropped: boolean;
  /** Someone is short of time, so keep it brief. */
  hurried: boolean;
};

/** Plays the last move and returns how long it takes the piece to land. */
export function showMove({ scene, board, position, move, facing, dropped, hurried }: MoveScene): number {
  const theme = themeAround(board);
  const manner = MANNERS[theme];
  const mover = partsOf(board, idOn(position, move.to));
  const victim = position.justTaken && partsOf(board, position.justTaken.id);
  const rook = castlingRook(move);
  const check = position.chess.isCheck() && !position.chess.isCheckmate();
  const sound = `${theme}-${check ? 'check' : 'move'}` as const;
  if (!mover) return 0;

  if (prefersReducedMotion()) {
    scene.animate(mover.seat, [{ opacity: 0 }, { opacity: 1 }], { duration: FADE });
    if (victim) scene.animate(victim.seat, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE });
    playSound(sound);
    return FADE;
  }

  const approach = victim ? CAPTURING[move.piece] : { ...QUIET[move.piece], easing: manner.easing };
  const duration = dropped ? 90 : victim && hurried ? HURRIED : approach.duration * manner.pace;
  const from = seatOf(move.from);
  const to = seatOf(move.to);
  const across = (to.x - from.x) * (facing === 'w' ? 1 : -1);

  if (dropped) {
    scene.animate(mover.body, [{ transform: 'translateY(-5%) scale(1.07)' }, { transform: 'none' }], {
      duration,
      easing: SETTLE,
    });
  } else {
    const timing = { duration, easing: approach.easing };
    // A capturing knight has to clear the piece it lands on, whatever it is made of.
    const height = victim && move.piece === 'n' ? approach.lift : approach.lift * manner.lift;
    scene.animate(mover.seat, travel(from, to, approach.bend), timing);
    scene.animate(mover.body, raise(height, manner.lean * (across < 0 ? -1 : 1)), timing);
    scene.animate(mover.shadow, shadowUnder(height), timing);
  }

  const castled = rook && partsOf(board, idOn(position, rook.to));
  if (rook && castled) {
    const timing = { duration: 240, easing: manner.easing };
    scene.animate(castled.seat, travel(seatOf(rook.from), seatOf(rook.to), 0), timing);
    scene.animate(castled.body, raise(7 * manner.lift), timing);
  }

  if (move.promotion) {
    const pawn = mover.seat.querySelector('[data-part="former-pawn"]');
    const swap = { duration: 160, delay: duration };
    scene.animate(pawn, [{ opacity: 1 }, { opacity: 0 }], swap);
    scene.animate(mover.body, [{ opacity: 0 }, { opacity: 1 }], swap);
  }

  const contact = dropped ? 0 : duration * approach.contact;
  if (victim) {
    // A hit from straight ahead sends it to the right.
    manner.takeAway(scene, victim, across < 0 ? -1 : 1, { delay: contact, duration: hurried ? HURRIED : 460 });
    if (move.piece === 'r' && !hurried) shake(scene, board, from, to, contact);
  }

  const landing = victim ? contact : duration * 0.85;
  const { with: moment, rate } = manner.moveSound;
  playSound(sound, {
    delay: check || moment === 'landing' ? landing - manner.knock : 0,
    rate: check ? 1 : victim ? 0.86 * rate : rate,
    gain: victim && !check ? 1.25 : 1,
  });

  return duration;
}

function shake(scene: Scene, board: Element, from: Seat, to: Seat, delay: number) {
  const x = Math.sign(to.x - from.x) * 2;
  const y = Math.sign(to.y - from.y) * 2;
  scene.animate(
    board,
    [
      { translate: '0 0' },
      { translate: `${x}px ${y}px` },
      { translate: `${-x / 2}px ${-y / 2}px` },
      { translate: '0 0' },
    ],
    { duration: 140, delay },
  );
}

/** The losing king's end. It stays that way, so the final position still tells the story after a reload. */
export function showCheckmate(scene: Scene, board: Element, position: Position, delay: number): number {
  const loser = position.chess.turn();
  const piece = position.pieces.find(({ type, color }) => type === 'k' && color === loser);
  const king = piece && partsOf(board, piece.id);
  if (!king) return 0;

  const theme = themeAround(board);
  const { lasts, soundAt } = MANNERS[theme].fall(scene, king, delay, prefersReducedMotion());
  scene.after(delay + soundAt, () => playSound(`${theme}-checkmate`));
  return delay + lasts;
}

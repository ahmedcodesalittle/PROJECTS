import type { Color, Move, PieceSymbol, Square } from 'chess.js';
import type { Position } from '@/features/game/game';
import { castlingRook } from '@/features/game/pieces';
import { type Scene, prefersReducedMotion } from '@/lib/animation';
import { playSound } from '@/lib/sound';
import { type Seat, seatOf, seatTransform } from './squares';

const SETTLE = 'cubic-bezier(.2, .7, .2, 1)';
const STRIKE = 'cubic-bezier(.5, .05, .8, .6)';
const FADE = 120;
const HURRIED = 160;

/** The wood recordings reach their knock about this long after they start. */
const KNOCK = 15;
const TOPPLE_KNOCK = 145;

type Approach = { duration: number; easing: string; contact: number; lift: number; bend: number };

const QUIET: Record<PieceSymbol, Approach> = {
  p: { duration: 200, easing: SETTLE, contact: 0.7, lift: 5, bend: 0 },
  n: { duration: 240, easing: SETTLE, contact: 0.7, lift: 34, bend: 0 },
  b: { duration: 220, easing: SETTLE, contact: 0.7, lift: 7, bend: 0 },
  r: { duration: 220, easing: SETTLE, contact: 0.7, lift: 7, bend: 0 },
  q: { duration: 230, easing: SETTLE, contact: 0.7, lift: 7, bend: 0 },
  k: { duration: 240, easing: SETTLE, contact: 0.7, lift: 5, bend: 0 },
};

/** Each attacker has its own way in. `contact` is how far through the approach it reaches the victim. */
const CAPTURING: Record<PieceSymbol, Approach> = {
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

function raise(height: number): Keyframe[] {
  return STEPS.map((t) => {
    const up = Math.sin(Math.PI * t);
    return { transform: `translateY(${-height * up}%) scale(${1 + 0.05 * up})` };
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

/** Turns a piece about the corner of its base, the way a solid object tips. Lengths are percentages of its size. */
function tipped(degrees: number, direction: number, slide = 0): string {
  const corner = { x: 30 * direction, y: 41 };
  const angle = (degrees * direction * Math.PI) / 180;
  const x = corner.x - (corner.x * Math.cos(angle) - corner.y * Math.sin(angle)) + slide * direction;
  const y = corner.y - (corner.x * Math.sin(angle) + corner.y * Math.cos(angle));
  return `translate(${x.toFixed(2)}%, ${y.toFixed(2)}%) rotate(${degrees * direction}deg)`;
}

const parts = (board: Element, id: string) => {
  const seat = board.querySelector(`[data-piece="${id}"]`);
  return {
    seat,
    body: seat?.querySelector('[data-part="body"]'),
    shadow: seat?.querySelector('[data-part="shadow"]'),
  };
};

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
  const mover = parts(board, idOn(position, move.to));
  const victim = position.justTaken && parts(board, position.justTaken.id);
  const rook = castlingRook(move);
  const check = position.chess.isCheck() && !position.chess.isCheckmate();

  if (prefersReducedMotion()) {
    scene.animate(mover.seat, [{ opacity: 0 }, { opacity: 1 }], { duration: FADE });
    if (victim) scene.animate(victim.seat, [{ opacity: 1 }, { opacity: 0 }], { duration: FADE });
    playSound(check ? 'check' : 'move');
    return FADE;
  }

  const approach = victim ? CAPTURING[move.piece] : QUIET[move.piece];
  const duration = dropped ? 90 : victim && hurried ? HURRIED : approach.duration;
  const from = seatOf(move.from);
  const to = seatOf(move.to);

  if (dropped) {
    scene.animate(mover.body, [{ transform: 'translateY(-5%) scale(1.07)' }, { transform: 'none' }], {
      duration,
      easing: SETTLE,
    });
  } else {
    const timing = { duration, easing: approach.easing };
    scene.animate(mover.seat, travel(from, to, approach.bend), timing);
    scene.animate(mover.body, raise(approach.lift), timing);
    scene.animate(mover.shadow, shadowUnder(approach.lift), timing);
  }

  if (rook) {
    const castled = parts(board, idOn(position, rook.to));
    scene.animate(castled.seat, travel(seatOf(rook.from), seatOf(rook.to), 0), { duration: 240, easing: SETTLE });
    scene.animate(castled.body, raise(7), { duration: 240, easing: SETTLE });
  }

  if (move.promotion) {
    const pawn = mover.seat?.querySelector('[data-part="former-pawn"]');
    const swap = { duration: 160, delay: duration };
    scene.animate(pawn, [{ opacity: 1 }, { opacity: 0 }], swap);
    scene.animate(mover.body, [{ opacity: 0 }, { opacity: 1 }], swap);
  }

  const contact = dropped ? 0 : duration * approach.contact;
  if (victim) {
    knockOver(scene, victim, awayFrom(from, to, facing), contact, hurried);
    if (move.piece === 'r' && !hurried) shake(scene, board, from, to, contact);
  }

  const sound = check ? 'check' : 'move';
  playSound(sound, {
    delay: (victim ? contact : duration * 0.85) - KNOCK,
    rate: victim && !check ? 0.86 : 1,
    gain: victim && !check ? 1.25 : 1,
  });

  return duration;
}

/** Which way the victim falls, as seen on screen. A hit from straight ahead tips it to the right. */
function awayFrom(from: Seat, to: Seat, facing: Color): 1 | -1 {
  const across = (to.x - from.x) * (facing === 'w' ? 1 : -1);
  return across < 0 ? -1 : 1;
}

function knockOver(
  scene: Scene,
  victim: ReturnType<typeof parts>,
  direction: 1 | -1,
  delay: number,
  hurried: boolean,
) {
  const duration = hurried ? HURRIED : 460;
  const fall: Keyframe[] = [
    { transform: tipped(0, direction), offset: 0, easing: 'cubic-bezier(.5, 0, .9, .6)' },
    { transform: tipped(84, direction, 8), offset: 0.42, easing: 'cubic-bezier(.2, .6, .5, 1)' },
    { transform: tipped(79, direction, 30), offset: 0.55 },
    { transform: tipped(104, direction, 78), offset: 1 },
  ];
  scene.animate(victim.body, fall, { duration, delay });
  scene.animate(victim.shadow, fall, { duration, delay });
  scene.animate(victim.seat, [{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], { duration, delay });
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

/** The losing king topples and rocks once. It stays down, so the final position still tells the story after a reload. */
export function showCheckmate(scene: Scene, board: Element, position: Position, delay: number): number {
  const loser = position.chess.turn();
  const king = position.pieces.find((piece) => piece.type === 'k' && piece.color === loser);
  if (!king) return 0;
  const { body, shadow } = parts(board, king.id);

  const reduced = prefersReducedMotion();
  const fall = reduced ? 0 : 420;
  const duration = reduced ? FADE : fall + 470;
  const at = (ms: number) => ms / duration;

  // Slides back a little as it goes, so it comes to rest on its own square.
  const down = tipped(88, 1, -60);
  const frames: Keyframe[] = reduced
    ? [{ transform: down }, { transform: down }]
    : [
        { transform: tipped(0, 1), offset: 0, easing: 'cubic-bezier(.6, 0, .9, .5)' },
        { transform: down, offset: at(fall), easing: 'cubic-bezier(.2, .6, .6, 1)' },
        { transform: tipped(76, 1, -57), offset: at(fall + 130), easing: 'cubic-bezier(.5, 0, .9, .6)' },
        { transform: down, offset: at(fall + 265), easing: 'cubic-bezier(.2, .6, .6, 1)' },
        { transform: tipped(85, 1, -60), offset: at(fall + 365), easing: 'cubic-bezier(.5, 0, .9, .6)' },
        { transform: down, offset: 1 },
      ];
  scene.animate(body, frames, { duration, delay, fill: 'both' });
  scene.animate(shadow, frames, { duration, delay, fill: 'both' });
  scene.after(Math.max(0, delay + fall - TOPPLE_KNOCK), () => playSound('checkmate'));
  return delay + duration;
}

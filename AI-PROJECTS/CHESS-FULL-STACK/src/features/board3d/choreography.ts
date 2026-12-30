import type { Color, Move, Square } from 'chess.js';
import type { Position } from '@/features/game/game';
import { castlingRook } from '@/features/game/pieces';
import { prefersReducedMotion } from '@/lib/animation';
import { playSound } from '@/lib/sound';
import { CAPTURING, FADE, HURRIED, QUIET, playMoveSound } from '../board/approaches';
import { MANNERS } from '../board/manners';
import { ENDINGS } from './endings';
import { type Actor, type Spot, type Stage, spotOf, veil } from './stage';

/** Enough to clear a king, since in the round a knight really does go over the top. */
const KNIGHT_LEAP = 1.15;
export const CARRIED = 0.16;

const DIMMED = 0.28;

type MoveScene = {
  stage: Stage;
  position: Position;
  move: Move;
  facing: Color;
  dropped: boolean;
  hurried: boolean;
};

const actorOn = ({ cast }: Stage, { pieces }: Position, square: Square) => {
  const piece = pieces.find((candidate) => candidate.square === square);
  return piece && cast.get(piece.id);
};

const arc = (progress: number) => Math.sin(Math.PI * progress);

function travel({ seat }: Actor, from: Spot, to: Spot, bend: number, progress: number) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const swing = arc(progress) * bend;
  seat.position.set(from.x + dx * progress - dz * swing, 0, from.z + dz * progress + dx * swing);
}

/** Plays the last move and returns how long it takes the piece to land. The timings are those of the flat board. */
export function showMove({ stage, position, move, facing, dropped, hurried }: MoveScene): number {
  const { timeline, kit } = stage;
  const manner = MANNERS[kit.theme];
  const mover = actorOn(stage, position, move.to);
  const { justTaken } = position;
  const victim = justTaken && stage.cast.get(justTaken.id);
  const check = position.chess.isCheck() && !position.chess.isCheckmate();
  if (!mover) return 0;

  if (victim) {
    victim.seat.visible = true;
    timeline.onRelease(() => {
      victim.seat.visible = false;
      victim.body.position.set(0, 0, 0);
      victim.body.rotation.set(0, 0, 0);
    });
  }

  if (prefersReducedMotion()) {
    const appearing = veil(stage, mover.mesh);
    const leaving = victim && veil(stage, victim.mesh);
    timeline.play({
      duration: FADE,
      step(progress) {
        appearing.opacity = progress;
        if (leaving) leaving.opacity = 1 - progress;
      },
    });
    playSound(`${kit.theme}-${check ? 'check' : 'move'}`);
    return FADE;
  }

  const leaping = move.piece === 'n';
  const approach = victim ? CAPTURING[move.piece] : { ...QUIET[move.piece], easing: manner.easing };
  const slower = manner.pace * (leaping ? 1.3 : 1);
  const duration = dropped ? 90 : victim && hurried ? HURRIED : approach.duration * slower;
  const from = spotOf(move.from);
  const to = spotOf(move.to);
  const across = (to.x - from.x) * (facing === 'w' ? 1 : -1);

  if (dropped) {
    timeline.play({ duration, easing: 'cubic-bezier(.2, .7, .2, 1)', step: (t) => (mover.body.position.y = CARRIED * (1 - t)) });
  } else {
    const height = leaping ? KNIGHT_LEAP : (approach.lift / 100) * manner.lift;
    const lean = ((manner.lean * Math.PI) / 180) * (across < 0 ? 1 : -1);
    timeline.play({
      duration,
      easing: approach.easing,
      step(progress) {
        travel(mover, from, to, approach.bend, progress);
        mover.body.position.y = height * arc(progress);
        mover.body.rotation.z = lean * arc(progress);
      },
    });
  }

  const rook = castlingRook(move);
  const castled = rook && actorOn(stage, position, rook.to);
  if (rook && castled) {
    // Round the outside of the king, because neither can pass through the other.
    const start = spotOf(rook.from);
    const end = spotOf(rook.to);
    const outward = Math.sign(end.x - start.x) * Math.sign(start.z);
    const bend = (outward * 0.62) / Math.abs(end.x - start.x);
    timeline.play({
      duration: 300,
      easing: 'cubic-bezier(.35, 0, .3, 1)',
      step: (progress) => travel(castled, start, end, bend * 1.4, progress),
    });
  }

  if (move.promotion) {
    const { mesh } = mover;
    const promoted = mesh.geometry;
    const material = mesh.material;
    timeline.play({
      delay: duration,
      duration: 180,
      easing: 'cubic-bezier(.2, .7, .2, 1)',
      step(progress) {
        const changed = progress > 0;
        mesh.geometry = changed ? promoted : kit.shapes.p;
        mesh.material = changed ? material : kit.materialFor(move.color, 'p');
        mesh.scale.y = changed ? 0.6 + 0.4 * progress : 1;
      },
    });
  }

  const contact = dropped ? 0 : duration * approach.contact;
  if (victim && justTaken) {
    const distance = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    const push = { x: (to.x - from.x) / distance, z: (to.z - from.z) / distance };
    const lasts = hurried ? HURRIED : 460;
    // Faded out is not gone: it would go on casting a shadow.
    timeline.play({ delay: contact, duration: lasts * 1.3, step: (t) => (victim.seat.visible = t < 1) });
    ENDINGS[kit.theme].takeAway(stage, victim, justTaken.type, push, {
      delay: contact,
      duration: lasts,
    });
  }

  playMoveSound({ theme: kit.theme, check, taking: Boolean(victim), landing: victim ? contact : duration * 0.85 });
  return duration;
}

/** Everything dims but the kings and whatever gives check, and the losing king meets its end. */
export function showCheckmate(stage: Stage, position: Position, matedBy: Square[], facing: Color, delay: number) {
  const { timeline, kit, surface } = stage;
  const { chess, pieces } = position;
  const loser = pieces.find(({ type, color }) => type === 'k' && color === chess.turn());
  const king = loser && stage.cast.get(loser.id);
  if (!king) return { settled: 0, sound: () => {}, soundAt: 0 };

  const others = pieces.filter(({ type, square }) => type !== 'k' && !matedBy.includes(square));
  const sheers = others.flatMap(({ id }) => {
    const actor = stage.cast.get(id);
    if (!actor) return [];
    const { mesh } = actor;
    mesh.castShadow = false;
    timeline.onRelease(() => {
      mesh.castShadow = true;
    });
    return [veil(stage, mesh)];
  });
  timeline.onRelease(() => surface.current?.color.setScalar(1));
  timeline.play({
    delay: Math.min(delay, 200),
    duration: 260,
    step(progress) {
      sheers.forEach((sheer) => (sheer.opacity = 1 - (1 - DIMMED) * progress));
      surface.current?.color.setScalar(1 - 0.5 * progress);
    },
  });

  const { lasts, soundAt } = ENDINGS[kit.theme].fall(stage, king, facing === 'w' ? 1 : -1, delay, prefersReducedMotion());
  timeline.onRelease(() => {
    king.body.position.set(0, 0, 0);
    king.body.rotation.set(0, 0, 0);
  });
  return { settled: delay + lasts, sound: () => playSound(`${kit.theme}-checkmate`), soundAt: delay + soundAt };
}

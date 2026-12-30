import type { PieceSymbol } from 'chess.js';
import * as THREE from 'three';
import type { Theme } from '@/features/settings/look';
import { DRIFT, TEAR } from '../board/manners/paper';
import { CRACK, HALVES_LAND, SETTLE } from '../board/manners/stone';
import { ROCK, TOPPLE, TOPPLE_KNOCK } from '../board/manners/wood';
import { shatter, splitInTwo, tearInTwo } from './fragments';
import { type Actor, type Spot, type Stage, veil } from './stage';
import { curve } from './timeline';
import { makeKingSection } from './turned';

type Timing = { delay: number; duration: number };

/** How a material gives way when it is captured, and how its king ends. The flat versions are in board/manners. */
type Ending = {
  takeAway: (stage: Stage, victim: Actor, type: PieceSymbol, push: Spot, timing: Timing) => void;
  fall: (stage: Stage, king: Actor, viewer: 1 | -1, delay: number, reduced: boolean) => { lasts: number; soundAt: number };
};

type Stop = { at: number; value: number; easing?: string };

/** One value moving through several stops. Each easing belongs to the stretch that starts there. */
function through(stops: Stop[]): (progress: number) => number {
  const stretches = stops.slice(1).map((to, index) => ({ from: stops[index], to, ease: curve(stops[index].easing) }));
  return (progress) => {
    const { from, to, ease } = stretches.find((stretch) => progress <= stretch.to.at) ?? stretches[stretches.length - 1];
    return from.value + (to.value - from.value) * ease((progress - from.at) / (to.at - from.at));
  };
}

const UP = new THREE.Vector3(0, 1, 0);

/** Leans something over the edge of its foot in the given direction, the way a solid object tips. */
function tip(body: THREE.Object3D, degrees: number, { x, z }: Spot, radius: number, slide = 0) {
  const push = new THREE.Vector3(x, 0, z);
  const edge = push.clone().multiplyScalar(radius);
  body.quaternion.setFromAxisAngle(UP.clone().cross(push), THREE.MathUtils.degToRad(degrees));
  body.position.copy(edge).sub(edge.clone().applyQuaternion(body.quaternion)).addScaledVector(push, slide);
}

/** Swaps a piece for its fragments until the scene is released. */
function breakUp({ timeline }: Stage, { body, mesh }: Actor, shapes: THREE.BufferGeometry[], section?: THREE.BufferGeometry) {
  const material = (mesh.material as THREE.MeshStandardMaterial).clone();
  material.side = THREE.DoubleSide;
  const parts = shapes.map((shape) => {
    const part = new THREE.Group();
    const piece = new THREE.Mesh(shape, material);
    piece.castShadow = true;
    piece.receiveShadow = true;
    part.add(piece);
    if (section) {
      const face = new THREE.Mesh(section, material);
      face.rotation.y = Math.PI / 2;
      part.add(face);
    }
    part.visible = false;
    body.add(part);
    return part;
  });
  timeline.onRelease(() => {
    mesh.visible = true;
    parts.forEach((part) => body.remove(part));
    shapes.forEach((shape) => shape.dispose());
    material.dispose();
  });
  const show = (broken: boolean) => {
    mesh.visible = !broken;
    parts.forEach((part) => (part.visible = broken));
  };
  return { parts, material, show };
}

const wood: Ending = {
  takeAway(stage, victim, _type, push, timing) {
    const sheer = veil(stage, victim.mesh);
    const lean = through([
      { at: 0, value: 0, easing: 'cubic-bezier(.5, 0, .9, .6)' },
      { at: 0.42, value: 94, easing: 'cubic-bezier(.2, .6, .5, 1)' },
      { at: 0.55, value: 89 },
      { at: 1, value: 96 },
    ]);
    const roll = through([
      { at: 0, value: 0 },
      { at: 0.42, value: 0.06, easing: 'cubic-bezier(.2, .6, .5, 1)' },
      { at: 1, value: 0.7 },
    ]);
    stage.timeline.play({
      ...timing,
      step(progress) {
        tip(victim.body, lean(progress), push, 0.29, roll(progress));
        sheer.opacity = progress < 0.55 ? 1 : (1 - progress) / 0.45;
      },
    });
  },

  fall({ timeline }, { body }, viewer, delay, reduced) {
    const lasts = reduced ? 120 : TOPPLE + ROCK;
    const at = (ms: number) => ms / lasts;
    // Past level, because the crown is narrower than the foot.
    const down = 95;
    const lean = through([
      { at: 0, value: 0, easing: 'cubic-bezier(.6, 0, .9, .5)' },
      { at: at(TOPPLE), value: down, easing: 'cubic-bezier(.2, .6, .6, 1)' },
      { at: at(TOPPLE + 130), value: 83, easing: 'cubic-bezier(.5, 0, .9, .6)' },
      { at: at(TOPPLE + 265), value: down, easing: 'cubic-bezier(.2, .6, .6, 1)' },
      { at: at(TOPPLE + 365), value: 92, easing: 'cubic-bezier(.5, 0, .9, .6)' },
      { at: 1, value: down },
    ]);
    const towards = { x: 0.92 * viewer, z: 0.392 * viewer };
    // Slides back a little as it goes, so it comes to rest across its own square.
    timeline.play({
      duration: lasts,
      delay,
      step: (progress) => {
        const angle = reduced ? down : lean(progress);
        tip(body, angle, towards, 0.33, (-0.72 * angle) / down);
      },
    });
    return { lasts, soundAt: reduced ? 0 : TOPPLE - TOPPLE_KNOCK };
  },
};

/** Where each shard is thrown, how high, and how far it turns. Foot first, as fragments.ts sorts them. */
const THROWN = [
  { x: 0.16, z: 0.52, up: 0.16, spin: 40 },
  { x: -0.24, z: -0.5, up: 0.14, spin: -34 },
  { x: 0.4, z: 0.26, up: 0.4, spin: 120 },
  { x: -0.42, z: 0.16, up: 0.46, spin: -105 },
  { x: 0.08, z: -0.44, up: 0.5, spin: 95 },
];

const stone: Ending = {
  takeAway(stage, victim, type, push, { delay, duration }) {
    const { parts, material, show } = breakUp(stage, victim, shatter(stage.kit.shapes[type]));
    material.transparent = true;
    const axis = new THREE.Vector3();
    stage.timeline.play({
      delay,
      duration: duration * 1.25,
      step(progress) {
        show(progress > 0);
        // Thrown up, then down onto the board, where it lies until it fades.
        const flight = Math.min(1, progress / 0.6);
        const away = 1 - (1 - flight) ** 2;
        parts.forEach((part, index) => {
          const { x, z, up, spin } = THROWN[index];
          const drop = index < 2 ? 0 : 0.5;
          axis.set(z, 0.2, -x).normalize();
          part.quaternion.setFromAxisAngle(axis, THREE.MathUtils.degToRad(spin * flight));
          part.position.set(
            (x + push.x * 0.25) * away,
            up * 4 * flight * (1 - flight) - drop * flight * flight + (index < 2 ? 0.04 : 0.24) * flight,
            (z + push.z * 0.25) * away,
          );
        });
        material.opacity = progress < 0.7 ? 1 : (1 - progress) / 0.3;
      },
    });
  },

  fall(stage, king, viewer, delay, reduced) {
    const lasts = reduced ? 120 : HALVES_LAND + SETTLE;
    const at = (ms: number) => ms / lasts;
    const section = makeKingSection();
    const { parts, show } = breakUp(stage, king, splitInTwo(stage.kit.shapes.k), section);
    stage.timeline.onRelease(() => section.dispose());
    const down = 94;
    const lean = through([
      { at: 0, value: 0 },
      { at: at(CRACK), value: 1.5, easing: 'cubic-bezier(.7, 0, .95, .6)' },
      { at: at(HALVES_LAND), value: down, easing: 'ease-out' },
      { at: at(HALVES_LAND + 70), value: 90, easing: 'ease-in' },
      { at: at(HALVES_LAND + 140), value: down },
      { at: 1, value: down },
    ]);
    stage.timeline.play({
      duration: lasts,
      delay,
      step(progress) {
        show(progress > 0 || reduced);
        const angle = reduced ? down : lean(progress);
        parts.forEach((part, index) => {
          const side = index ? 1 : -1;
          tip(part, angle, { x: 0.86 * side, z: 0.51 * side * viewer }, 0.33, (-0.42 * angle) / down);
        });
      },
    });
    return { lasts, soundAt: 0 };
  },
};

const paper: Ending = {
  takeAway(stage, victim, _type, push, timing) {
    const sheer = veil(stage, victim.mesh);
    // Pushed over backwards, away from whoever took it. Straight from the side, it still has to fall one way.
    const back = { x: 0, z: push.z < 0 ? -1 : 1 };
    const fold = through([
      { at: 0, value: 0, easing: 'cubic-bezier(.5, 0, .8, .5)' },
      { at: 0.45, value: 87 },
      { at: 1, value: 87 },
    ]);
    const slip = curve('cubic-bezier(.4, 0, .8, .6)');
    stage.timeline.play({
      ...timing,
      step(progress) {
        tip(victim.body, fold(progress), back, 0.05);
        const gone = slip(Math.max(0, (progress - 0.45) / 0.55));
        victim.body.position.x += (push.x < 0 ? -0.8 : 0.8) * gone;
        victim.body.position.y += 0.05 * Math.min(1, progress / 0.45);
        sheer.opacity = progress < 0.6 ? 1 : (1 - progress) / 0.4;
      },
    });
  },

  fall(stage, king, viewer, delay, reduced) {
    const lasts = reduced ? 120 : TEAR + DRIFT;
    const { parts, show } = breakUp(stage, king, tearInTwo(stage.kit.shapes.k));
    const pull = curve('cubic-bezier(.6, 0, .8, .7)');
    const drift = curve('cubic-bezier(.45, 0, .7, 1)');
    const turned = new THREE.Quaternion();
    stage.timeline.play({
      duration: lasts,
      delay,
      step(progress) {
        show(progress > 0 || reduced);
        const torn = reduced ? 1 : pull(Math.min(1, (progress * lasts) / TEAR));
        const fallen = reduced ? 1 : drift(Math.max(0, (progress * lasts - TEAR) / DRIFT));
        parts.forEach((half, index) => {
          const side = index ? 1 : -1;
          // Held at the foot until the last fibre goes. Then one half drops back and the other forward.
          tip(half, 86 * fallen, { x: 0, z: side * viewer }, 0.04);
          turned.setFromAxisAngle(new THREE.Vector3(0, 0, 1), THREE.MathUtils.degToRad(-side * (8 * torn + 6 * fallen)));
          half.quaternion.multiply(turned);
          half.position.x += side * (0.03 * torn + 0.1 * fallen);
          half.position.y += 0.05 * fallen;
          half.position.z -= side * viewer * 0.3 * fallen;
        });
      },
    });
    return { lasts, soundAt: 0 };
  },
};

export const ENDINGS: Record<Theme, Ending> = { wood, paper, stone };

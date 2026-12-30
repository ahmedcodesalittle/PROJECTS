import { type Manner, fadeOut, tipped } from './manner';

export const TOPPLE = 420;
export const ROCK = 470;
export const TOPPLE_KNOCK = 145;

/** Turned wood: it lifts, lands with a firm stop, and topples when it loses. */
export const wood: Manner = {
  lift: 1,
  lean: 0,
  easing: 'cubic-bezier(.2, .7, .2, 1)',
  pace: 1,
  moveSound: { with: 'landing', rate: 1 },
  knock: 15,

  takeAway(scene, { seat, body, shadow }, direction, timing) {
    const roll: Keyframe[] = [
      { transform: tipped(0, direction), offset: 0, easing: 'cubic-bezier(.5, 0, .9, .6)' },
      { transform: tipped(84, direction, 8), offset: 0.42, easing: 'cubic-bezier(.2, .6, .5, 1)' },
      { transform: tipped(79, direction, 30), offset: 0.55 },
      { transform: tipped(104, direction, 78), offset: 1 },
    ];
    scene.animate(body, roll, timing);
    scene.animate(shadow, roll, timing);
    fadeOut(scene, seat, timing);
  },

  fall(scene, { body, shadow }, delay, reduced) {
    const duration = reduced ? 120 : TOPPLE + ROCK;
    const at = (ms: number) => ms / duration;
    // Slides back a little as it goes, so it comes to rest on its own square.
    const down = tipped(88, 1, -60);
    const frames: Keyframe[] = reduced
      ? [{ transform: down }, { transform: down }]
      : [
          { transform: tipped(0, 1), offset: 0, easing: 'cubic-bezier(.6, 0, .9, .5)' },
          { transform: down, offset: at(TOPPLE), easing: 'cubic-bezier(.2, .6, .6, 1)' },
          { transform: tipped(76, 1, -57), offset: at(TOPPLE + 130), easing: 'cubic-bezier(.5, 0, .9, .6)' },
          { transform: down, offset: at(TOPPLE + 265), easing: 'cubic-bezier(.2, .6, .6, 1)' },
          { transform: tipped(85, 1, -60), offset: at(TOPPLE + 365), easing: 'cubic-bezier(.5, 0, .9, .6)' },
          { transform: down, offset: 1 },
        ];
    scene.animate(body, frames, { duration, delay, fill: 'both' });
    scene.animate(shadow, frames, { duration, delay, fill: 'both' });
    return { lasts: duration, soundAt: reduced ? 0 : TOPPLE - TOPPLE_KNOCK };
  },
};

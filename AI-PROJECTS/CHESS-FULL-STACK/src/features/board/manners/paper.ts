import { type Manner, cutUp, fadeOut } from './manner';

/** The recording is one long tear, over in about a third of a second. */
export const TEAR = 360;
export const DRIFT = 340;

/** A ragged line down the middle of the king, shared by both halves. */
const EDGE = ['53% 0%', '47% 11%', '55% 21%', '46% 33%', '54% 44%', '45% 56%', '52% 67%', '44% 79%', '50% 90%', '46% 100%'];
const LEFT = ['0% 0%', ...EDGE, '0% 100%'].join(', ');
const RIGHT = [...EDGE, '100% 100%', '100% 0%'].join(', ');

/** Flattens a piece towards its base, as if folded down onto the board. */
const folded = (height: number, slide: number, lean: number) =>
  `translate(${slide}%, 41%) rotate(${lean}deg) scaleY(${height}) translateY(-41%)`;

/** Stiff card: it slides with a slight tilt, folds flat when taken, and tears in two. */
export const paper: Manner = {
  lift: 0.45,
  lean: 7,
  easing: 'cubic-bezier(.3, .5, .2, 1)',
  pace: 1,
  moveSound: { with: 'movement', rate: 1.25 },
  knock: 5,

  takeAway(scene, { seat, body, shadow }, direction, timing) {
    const fold: Keyframe[] = [
      { transform: folded(1, 0, 0), offset: 0, easing: 'cubic-bezier(.5, 0, .8, .5)' },
      { transform: folded(0.09, 0, 0), offset: 0.45, easing: 'cubic-bezier(.4, 0, .8, .6)' },
      { transform: folded(0.09, 95 * direction, 9 * direction), offset: 1 },
    ];
    scene.animate(body, fold, timing);
    scene.animate(shadow, fold, timing);
    fadeOut(scene, seat, timing, 0.6);
  },

  fall(scene, { body, shadow }, delay, reduced) {
    const lasts = reduced ? 120 : TEAR + DRIFT;
    const [left, right] = cutUp(scene, body, [LEFT, RIGHT], delay);
    const pull = (side: -1 | 1): Keyframe[] => {
      const apart = `translate(${13 * side}%, ${side < 0 ? 4 : 1}%) rotate(${11 * side}deg)`;
      if (reduced) return [{ transform: apart }, { transform: apart }];
      return [
        { transform: 'none', easing: 'cubic-bezier(.6, 0, .8, .7)' },
        // Held at the foot until the last fibre goes.
        { transform: `translate(${4 * side}%, 0%) rotate(${7 * side}deg)`, offset: TEAR / lasts, easing: 'ease-out' },
        { transform: apart },
      ];
    };
    scene.animate(left, pull(-1), { duration: lasts, delay, fill: 'both' });
    scene.animate(right, pull(1), { duration: lasts, delay, fill: 'both' });
    scene.animate(shadow, [{ opacity: 1 }, { opacity: 0.5 }], { duration: lasts, delay, fill: 'both' });
    return { lasts, soundAt: 0 };
  },
};

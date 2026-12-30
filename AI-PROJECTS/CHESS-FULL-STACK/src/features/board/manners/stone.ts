import { type Direction, type Manner, cutUp, fadeOut, tipped } from './manner';

/** In the recording the crack comes at once and the halves land this much later. */
export const CRACK = 35;
export const HALVES_LAND = 370;
export const SETTLE = 260;

/** Five pieces that meet at one point, a little off centre, as a blow would leave them. */
const HEART = '47% 58%';
const RIM = ['0% 0%', '40% 0%', '100% 0%', '100% 47%', '100% 100%', '56% 100%', '0% 100%', '0% 50%'];
const SHARDS = [
  { rim: [0, 1], x: -30, y: -16, spin: -34 },
  { rim: [1, 2, 3], x: 26, y: -20, spin: 28 },
  { rim: [3, 4, 5], x: 40, y: 10, spin: 40 },
  { rim: [5, 6, 7], x: -20, y: 16, spin: -22 },
  { rim: [7, 0], x: -42, y: 0, spin: -46 },
].map(({ rim, ...flight }) => ({ ...flight, outline: [HEART, ...rim.map((corner) => RIM[corner])].join(', ') }));

const EDGE = ['50% 0%', '46% 18%', '54% 34%', '47% 52%', '53% 70%', '48% 86%', '51% 100%'];
const LEFT = ['0% 0%', ...EDGE, '0% 100%'].join(', ');
const RIGHT = [...EDGE, '100% 100%', '100% 0%'].join(', ');

/** Polished stone: heavy to start, no bounce, and it breaks rather than falls. */
export const stone: Manner = {
  lift: 0.3,
  lean: 0,
  easing: 'cubic-bezier(.55, 0, .25, 1)',
  pace: 1.08,
  moveSound: { with: 'movement', rate: 1.3 },
  knock: 5,

  takeAway(scene, { seat, body, shadow }, direction, timing) {
    cutUp(scene, body, SHARDS.map(({ outline }) => outline), timing.delay).forEach((shard, index) => {
      const { x, y, spin } = SHARDS[index];
      const thrown = x + 14 * direction;
      scene.animate(
        shard,
        [
          { transform: 'none', easing: 'cubic-bezier(.1, .7, .4, 1)' },
          { transform: `translate(${thrown}%, ${y - 5}%) rotate(${spin * 0.8}deg)`, offset: 0.4, easing: 'ease-in' },
          { transform: `translate(${thrown * 1.12}%, ${y + 12}%) rotate(${spin}deg)`, offset: 0.66 },
          { transform: `translate(${thrown * 1.12}%, ${y + 12}%) rotate(${spin}deg)` },
        ],
        timing,
      );
    });
    scene.animate(shadow, [{ opacity: 1 }, { opacity: 0 }], { ...timing, duration: timing.duration / 2 });
    fadeOut(scene, seat, timing, 0.68);
  },

  fall(scene, { body, shadow }, delay, reduced) {
    const lasts = reduced ? 120 : HALVES_LAND + SETTLE;
    const at = (ms: number) => ms / lasts;
    const halves = cutUp(scene, body, [LEFT, RIGHT], delay);
    halves.forEach((half, index) => {
      const direction: Direction = index ? 1 : -1;
      const down = tipped(82, direction, -44);
      const frames: Keyframe[] = reduced
        ? [{ transform: down }, { transform: down }]
        : [
            { transform: 'none', offset: 0 },
            { transform: `translateX(${2.5 * direction}%)`, offset: at(CRACK), easing: 'cubic-bezier(.7, 0, .95, .6)' },
            { transform: down, offset: at(HALVES_LAND), easing: 'ease-out' },
            { transform: tipped(79, direction, -44), offset: at(HALVES_LAND + 70), easing: 'ease-in' },
            { transform: down, offset: at(HALVES_LAND + 140) },
            { transform: down, offset: 1 },
          ];
      scene.animate(half, frames, { duration: lasts, delay, fill: 'both' });
    });
    scene.animate(shadow, [{ opacity: 1 }, { opacity: 0 }], { duration: Math.min(lasts, 300), delay, fill: 'both' });
    return { lasts, soundAt: 0 };
  },
};

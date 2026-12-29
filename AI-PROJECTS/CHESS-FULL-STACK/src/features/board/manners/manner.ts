import type { Scene } from '@/lib/animation';

export type Parts = { seat: Element; body: Element; shadow: Element | null };

/** Which way something falls, as seen on screen. */
export type Direction = 1 | -1;

/** How a material behaves: the way it moves, gives way, and ends. */
export type Manner = {
  /** Multiplies how high a piece is lifted as it travels. */
  lift: number;
  /** Degrees it leans on the way, like card caught by the air. */
  lean: number;
  /** Replaces the usual easing on quiet moves. */
  easing: string;
  /** Slowest and fastest are kept within the same range for every theme; this only shifts them. */
  pace: number;
  moveSound: {
    /** A knock belongs to the landing. A slide or a rustle belongs to the whole move. */
    with: 'landing' | 'movement';
    rate: number;
  };
  /** Milliseconds from the start of a recording to the moment of impact. */
  knock: number;
  takeAway: (scene: Scene, victim: Parts, direction: Direction, timing: { delay: number; duration: number }) => void;
  /** Returns how long it lasts, and when its sound should start so that the two line up. */
  fall: (scene: Scene, king: Parts, delay: number, reduced: boolean) => { lasts: number; soundAt: number };
};

/** Turns a piece about the corner of its base, the way a solid object tips. Lengths are percentages of its size. */
export function tipped(degrees: number, direction: Direction, slide = 0): string {
  const corner = { x: 30 * direction, y: 41 };
  const angle = (degrees * direction * Math.PI) / 180;
  const x = corner.x - (corner.x * Math.cos(angle) - corner.y * Math.sin(angle)) + slide * direction;
  const y = corner.y - (corner.x * Math.sin(angle) + corner.y * Math.cos(angle));
  return `translate(${x.toFixed(2)}%, ${y.toFixed(2)}%) rotate(${degrees * direction}deg)`;
}

/** Cuts a piece along the given outlines. The original is hidden for as long as the scene holds. */
export function cutUp(scene: Scene, body: Element, outlines: string[], delay: number): HTMLElement[] {
  // Until the break, the whole piece is shown and the parts are not.
  scene.animate(body, [{ opacity: 1 }, { opacity: 0 }], { duration: 1, delay, fill: 'both' });
  return outlines.map((outline) => {
    const part = body.cloneNode(true) as HTMLElement;
    part.dataset.part = 'fragment';
    part.style.clipPath = `polygon(${outline})`;
    body.parentElement?.append(part);
    scene.prop(part);
    scene.animate(part, [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay, fill: 'both' });
    return part;
  });
}

export const fadeOut = (scene: Scene, seat: Element, timing: { delay: number; duration: number }, from = 0.55) =>
  scene.animate(seat, [{ opacity: 1 }, { opacity: 1, offset: from }, { opacity: 0 }], timing);

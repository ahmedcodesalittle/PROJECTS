export type Tween = {
  duration: number;
  delay?: number;
  /** Any CSS cubic-bezier(). Straight through when left out. */
  easing?: string;
  /** Called with 0 to 1. Holds at 0 until the delay is over. */
  step: (progress: number) => void;
};

/** The same curves as the stylesheet, worked out by hand because WebGL has no transitions. */
export function curve(easing?: string): (progress: number) => number {
  const [x1, y1, x2, y2] = easing?.match(/-?\d*\.?\d+/g)?.map(Number) ?? [];
  if (y2 === undefined) return (progress) => progress;
  const along = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (progress) => {
    if (progress <= 0 || progress >= 1) return Math.min(1, Math.max(0, progress));
    let low = 0;
    let high = 1;
    for (let round = 0; round < 18; round++) {
      const middle = (low + high) / 2;
      if (along(x1, x2, middle) < progress) low = middle;
      else high = middle;
    }
    return along(y1, y2, (low + high) / 2);
  };
}

type Running = Required<Pick<Tween, 'duration' | 'delay' | 'step'>> & { ease: (t: number) => number; since: number | null };

/** The 3D twin of a scene in lib/animation: a group of movements that can all be brought to their end at once. */
export class Timeline {
  private running = new Set<Running>();
  private undoing: (() => void)[] = [];

  /** `wake` asks for a frame. Nothing is drawn while the board is still. */
  constructor(private wake: () => void) {}

  get busy() {
    return this.running.size > 0;
  }

  play({ duration, delay = 0, easing, step }: Tween) {
    this.running.add({ duration, delay, step, ease: curve(easing), since: null });
    step(0);
    this.wake();
  }

  /** Draws once more, for something moved by hand. */
  nudge() {
    this.wake();
  }

  /** Puts something back as it was when the scene is released. */
  onRelease(undo: () => void) {
    this.undoing.push(undo);
  }

  tick(now: number) {
    for (const tween of [...this.running]) {
      // Counted from the first frame drawn, so a slow start never skips the beginning.
      tween.since ??= now;
      const progress = (now - tween.since - tween.delay) / tween.duration;
      if (progress >= 1) this.running.delete(tween);
      if (progress >= 0) tween.step(tween.ease(Math.min(1, progress)));
    }
    if (this.busy) this.wake();
  }

  finish() {
    const unfinished = [...this.running];
    this.running.clear();
    unfinished.forEach((tween) => tween.step(1));
    this.wake();
  }

  release() {
    this.undoing.forEach((undo) => undo());
    this.undoing = [];
    this.wake();
  }
}

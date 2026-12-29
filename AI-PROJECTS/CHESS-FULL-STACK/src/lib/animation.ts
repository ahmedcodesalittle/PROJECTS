export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A group of animations that can all be brought to their end at once, so nothing on screen ever blocks a move. */
export function createScene() {
  const running = new Set<Animation>();
  const timers = new Set<number>();
  const held = new Set<Animation>();

  return {
    animate(element: Element | null | undefined, frames: Keyframe[], options: KeyframeAnimationOptions) {
      if (!element) return null;
      const animation = element.animate(frames, { fill: 'backwards', ...options });
      running.add(animation);
      if (options.fill === 'both' || options.fill === 'forwards') held.add(animation);
      animation.finished.then(
        () => running.delete(animation),
        () => running.delete(animation),
      );
      return animation;
    },
    after(delay: number, act: () => void) {
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        act();
      }, delay);
      timers.add(timer);
    },
    finish() {
      running.forEach((animation) => animation.finish());
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    },
    /** Lets go of anything holding its final pose, such as a fallen king. */
    release() {
      held.forEach((animation) => animation.cancel());
      held.clear();
    },
  };
}

export type Scene = ReturnType<typeof createScene>;

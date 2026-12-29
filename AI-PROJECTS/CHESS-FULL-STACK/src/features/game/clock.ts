import type { Color } from 'chess.js';

export type Minutes = 5 | 10 | 30;

/**
 * Time left is stored as of `since`. While a side is running, the real time left is
 * worked out from the wall clock, so a throttled tab or a reload cannot slow it down.
 */
export type Clock = {
  remaining: Record<Color, number>;
  running: Color | null;
  since: number;
};

export const LOW_TIME = 20_000;

/** A reload takes seconds. Anything longer means the players walked away. */
const ABSENCE = 90_000;

export function newClock(minutes: Minutes): Clock {
  const each = minutes * 60_000;
  return { remaining: { w: each, b: each }, running: null, since: 0 };
}

export function timeLeft(clock: Clock, side: Color, now: number): number {
  const spent = clock.running === side ? Math.max(0, now - clock.since) : 0;
  return Math.max(0, clock.remaining[side] - spent);
}

/** Called when `mover` completes a move. White's first move is free and starts Black's clock. */
export function pressClock(clock: Clock, mover: Color, now: number): Clock {
  return {
    remaining: { ...clock.remaining, [mover]: timeLeft(clock, mover, now) },
    running: mover === 'w' ? 'b' : 'w',
    since: now,
  };
}

export function stopClock(clock: Clock, now: number): Clock {
  return {
    remaining: { w: timeLeft(clock, 'w', now), b: timeLeft(clock, 'b', now) },
    running: null,
    since: now,
  };
}

export function flagFall(clock: Clock, now: number): Color | null {
  return clock.running && timeLeft(clock, clock.running, now) === 0 ? clock.running : null;
}

/** Two people sharing a device pause the game by closing it, so a long absence costs nobody time. */
export function resumeAfterAbsence(clock: Clock, lastSeen: number, now: number): Clock {
  const away = now - lastSeen;
  return clock.running && away > ABSENCE ? { ...clock, since: clock.since + away } : clock;
}

export function clockFace(ms: number): string {
  if (ms > 0 && ms < LOW_TIME) {
    const tenths = Math.ceil(ms / 100);
    return `0:${String(Math.floor(tenths / 10)).padStart(2, '0')}.${tenths % 10}`;
  }
  const seconds = Math.ceil(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

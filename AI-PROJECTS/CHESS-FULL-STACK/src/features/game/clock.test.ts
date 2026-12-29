import { describe, expect, it } from 'vitest';
import { clockFace, flagFall, newClock, pressClock, resumeAfterAbsence, stopClock, timeLeft } from './clock';

const START = 1_000_000;
const MINUTE = 60_000;

describe('clock', () => {
  it('gives White a free first move and then runs Black', () => {
    const clock = pressClock(newClock(5), 'w', START);
    expect(clock.running).toBe('b');
    expect(timeLeft(clock, 'w', START + 9000)).toBe(5 * MINUTE);
    expect(timeLeft(clock, 'b', START + 9000)).toBe(5 * MINUTE - 9000);
  });

  it('charges only the side that was thinking', () => {
    let clock = pressClock(newClock(5), 'w', START);
    clock = pressClock(clock, 'b', START + 4000);
    clock = pressClock(clock, 'w', START + 10_000);
    expect(clock.remaining).toEqual({ w: 5 * MINUTE - 6000, b: 5 * MINUTE - 4000 });
  });

  it('is unaffected by how rarely a hidden tab wakes up', () => {
    const clock = pressClock(newClock(5), 'w', START);
    expect(flagFall(clock, START + 5 * MINUTE - 1)).toBeNull();
    expect(flagFall(clock, START + 7 * MINUTE)).toBe('b');
    expect(timeLeft(clock, 'b', START + 7 * MINUTE)).toBe(0);
  });

  it('keeps running through a reload but not through a long absence', () => {
    const clock = pressClock(newClock(10), 'w', START);
    const closed = START + 30_000;

    const reloaded = resumeAfterAbsence(clock, closed, closed + 3000);
    expect(timeLeft(reloaded, 'b', closed + 3000)).toBe(10 * MINUTE - 33_000);

    const nextDay = closed + 24 * 60 * MINUTE;
    expect(timeLeft(resumeAfterAbsence(clock, closed, nextDay), 'b', nextDay)).toBe(10 * MINUTE - 30_000);
  });

  it('holds still once stopped', () => {
    const clock = stopClock(pressClock(newClock(5), 'w', START), START + 1000);
    expect(timeLeft(clock, 'b', START + 90_000)).toBe(5 * MINUTE - 1000);
  });

  it('shows tenths only when time is short', () => {
    expect(clockFace(5 * MINUTE)).toBe('5:00');
    expect(clockFace(61_000)).toBe('1:01');
    expect(clockFace(20_000)).toBe('0:20');
    expect(clockFace(19_940)).toBe('0:20.0');
    expect(clockFace(9_310)).toBe('0:09.4');
    expect(clockFace(0)).toBe('0:00');
  });
});

import { Chess, type Move } from 'chess.js';
import { describe, expect, it } from 'vitest';
import type { Spoken } from '@/features/game/game';
import { seededRandom } from '@/lib/random';
import type { BotId } from './roster';
import { LINES, lineFor, remarkOnMove, remarkOnSwing, willAcceptDraw } from './speech';

const random = seededRandom('speech');

function remarkAfter(sans: string, bot: 'w' | 'b', timeLeft: number | null = null) {
  const chess = new Chess();
  const moves: Move[] = sans.split(' ').map((san) => chess.move(san));
  return remarkOnMove({ moves, bot, inCheck: chess.isCheck(), result: null, timeLeft })?.moment;
}

describe('lines', () => {
  it.each(Object.keys(LINES) as BotId[])('%s has enough to say, briefly', (bot) => {
    const everything = Object.values(LINES[bot]);
    everything.forEach((lines) => expect(lines.length).toBeGreaterThanOrEqual(3));
    everything.flat().forEach((line) => expect(line.length).toBeLessThan(90));
    expect(new Set(everything.flat()).size).toBe(everything.flat().length);
  });
});

describe('when to speak', () => {
  it('never repeats a line in a game', () => {
    const said: Spoken[] = [];
    for (let ply = 0; ply < 200; ply += 8) {
      const text = lineFor('viktor', { moment: 'givesCheck', big: false }, said, ply, random);
      if (text) said.push({ ply, text });
    }
    expect(said).toHaveLength(LINES.viktor.givesCheck.length);
    expect(new Set(said.map(({ text }) => text)).size).toBe(said.length);
  });

  it('keeps quiet for four moves unless something big happens', () => {
    const said = [{ ply: 20, text: 'Hm.' }];
    expect(lineFor('ines', { moment: 'mistake', big: false }, said, 27, random)).toBeNull();
    expect(lineFor('ines', { moment: 'mistake', big: false }, said, 28, random)).not.toBeNull();
    expect(lineFor('ines', { moment: 'loses', big: true }, said, 21, random)).not.toBeNull();
  });

  it('tells a trade from a win', () => {
    expect(remarkAfter('e4 d5 exd5 Qxd5 Nc3 Qxg2 Bxg2', 'w')).toBe('winsMaterial');
    expect(remarkAfter('e4 d5 exd5 Qxd5 Nc3 Qxg2 Bxg2', 'b')).toBe('losesMaterial');
    expect(remarkAfter('e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6', 'b')).toBe('opening');
  });

  it('notices checks and the clock', () => {
    expect(remarkAfter('e4 f5 Qh5+', 'w')).toBe('givesCheck');
    expect(remarkAfter('e4 f5 Qh5+', 'b')).toBe('receivesCheck');
    expect(remarkAfter('e4 e5', 'b', 12_000)).toBe('lowTime');
  });

  it('comments on surprises, not on small changes', () => {
    expect(remarkOnSwing(0, 200, 'normal')?.moment).toBe('mistake');
    expect(remarkOnSwing(0, -200, 'normal')?.moment).toBe('strongMove');
    expect(remarkOnSwing(0, 60, 'normal')).toBeNull();
    expect(remarkOnSwing(0, 200, 'relaxed')).toBeNull();
  });

  it('takes a draw when losing, or when nothing is left to play for', () => {
    expect(willAcceptDraw(-150, 20)).toBe(true);
    expect(willAcceptDraw(10, 40)).toBe(true);
    expect(willAcceptDraw(10, 15)).toBe(false);
    expect(willAcceptDraw(300, 40)).toBe(false);
  });
});

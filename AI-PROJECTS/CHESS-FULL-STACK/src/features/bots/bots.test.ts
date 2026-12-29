import { Chess } from 'chess.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Turn } from '@/features/game/game';
import type { Engine } from '@/lib/engine';
import { oneOf, seededRandom } from '@/lib/random';
import { chooseForBiscuit, chooseMove, fromUci, searchFor, toUci } from './choose';
import { decide, movesOutOfBook } from './decide';
import { LINES as BOOK } from './openingBook';
import { BOTS, type BotId, type Mood, ROSTER } from './roster';
import { nodeEngine } from './testEngine';

const EVERY_BOT: BotId[] = [...ROSTER.map(({ id }) => id), 'biscuit'];
const LEVEL: Mood = { move: 12, piecesLeft: 20, timeLeft: null, outOfBook: null, best: 0 };

let engine: Engine;
let quickEngine: Engine;
beforeAll(() => {
  engine = nodeEngine();
  // Full games need many moves, not good ones.
  quickEngine = { ...engine, search: (search) => engine.search({ ...search, nodes: 400, depth: 2 }) };
});
afterAll(() => engine.close());

describe('full games', () => {
  it.each(EVERY_BOT)('%s plays 20 games without an illegal move', async (bot) => {
    for (let round = 0; round < 20; round++) {
      const random = seededRandom(`${bot}${round}`);
      const side = round % 2 ? 'b' : 'w';
      const chess = new Chess();
      const turns: Turn[] = [];
      while (!chess.isGameOver()) {
        let turn: Turn;
        if (chess.turn() === side) {
          const clock = { left: Math.max(1000, 300_000 - turns.length * 3000), total: 300_000 };
          turn = (await decide(quickEngine, { bot, strength: 'normal', chess, turns, clock, random })).turn;
        } else {
          const { from, to, promotion } = oneOf(chess.moves({ verbose: true }), random);
          turn = { from, to, promotion };
        }
        chess.move(turn);
        turns.push(turn);
      }
    }
  }, 120_000);
});

describe('weaknesses', () => {
  it('Dev gets careless as his clock runs down', () => {
    const at = (timeLeft: number) => BOTS.dev.carelessness({ ...LEVEL, timeLeft });
    expect(at(1)).toBeLessThan(at(0.5));
    expect(at(0.5)).toBeLessThan(at(0.1));
  });

  it('Dev gets careless in long games without a clock', () => {
    const at = (move: number) => BOTS.dev.carelessness({ ...LEVEL, move });
    expect(at(10)).toBe(at(25));
    expect(at(40)).toBeGreaterThan(at(25));
  });

  it('Professor Adeyemi struggles once the book runs out', () => {
    const at = (outOfBook: number | null) => BOTS.adeyemi.carelessness({ ...LEVEL, outOfBook });
    expect(at(0)).toBeGreaterThan(at(null) * 2);
    const line = BOOK['Italian Game'].split(' ').slice(0, 6);
    const turns = (sans: string[]) => {
      const chess = new Chess();
      return sans.map((san) => fromUci(chess.move(san).lan));
    };
    expect(movesOutOfBook(turns(line), 'w')).toBeNull();
    expect(movesOutOfBook(turns(['a3', 'h5', 'h4', 'a5']), 'w')).toBeGreaterThan(0);
  });

  it('Ines is happier with fewer pieces', () => {
    const at = (piecesLeft: number) => BOTS.ines.carelessness({ ...LEVEL, piecesLeft });
    expect(at(30)).toBeGreaterThan(at(10));
  });
});

describe('taste', () => {
  const choices = (bot: keyof typeof BOTS, fen: string, moves: string[]) => {
    const candidates = moves.map((move) => ({ move, score: 0, line: [move] }));
    const counts = new Map<string, number>();
    for (let i = 0; i < 200; i++) {
      const { move } = chooseMove(BOTS[bot], 'normal', new Chess(fen), candidates, LEVEL, seededRandom(`${bot}${i}`));
      counts.set(move, (counts.get(move) ?? 0) + 1);
    }
    return (move: string) => (counts.get(move) ?? 0) / 200;
  };

  it('given equal moves, Viktor checks and Marguerite does not', () => {
    const fen = 'rnbqkbnr/ppp2ppp/8/3pp3/3PP3/8/PPP2PPP/RNBQKBNR w KQkq - 0 3';
    expect(choices('viktor', fen, ['f1b5', 'a2a3'])('f1b5')).toBeGreaterThan(0.65);
    expect(choices('marguerite', fen, ['f1b5', 'a2a3'])('f1b5')).toBeLessThan(0.5);
  });

  it('given equal moves, Ines trades queens', () => {
    const fen = 'rnb1kbnr/ppp2ppp/4p3/3q4/3Q4/8/PPP2PPP/RNB1KBNR w KQkq - 0 5';
    expect(choices('ines', fen, ['d4d5', 'd4e3'])('d4d5')).toBeGreaterThan(0.6);
  });
});

describe('Biscuit', () => {
  it('opens oddly but soundly, as either side', async () => {
    for (const turns of [[], [fromUci('e2e4')]]) {
      const chess = new Chess();
      turns.forEach((turn) => chess.move(turn));
      const candidates = await engine.search({ ...searchFor('biscuit', 'serious', chess, turns), nodes: 200_000 });
      const { move, score } = chooseForBiscuit(1, candidates, seededRandom('crumb'));
      expect(move).toMatch(/^([ah]2[ah]3|[b-e]2[b-e]3|[ah]7[ah]6|[b-e]7[b-e]6)$/);
      expect(candidates[0].score - score).toBeLessThanOrEqual(60);
    }
  });

  it('then stays within 10 centipawns of the best move', () => {
    const candidates = [30, 24, 12].map((score, index) => ({ move: `m${index}`, score, line: [] }));
    for (let i = 0; i < 50; i++) {
      expect(chooseForBiscuit(9, candidates, seededRandom(String(i))).score).toBeGreaterThanOrEqual(20);
    }
  });
});

describe('the engine', () => {
  it('finds a mate, and reports failure instead of hanging', async () => {
    const moves = ['f2f3', 'e7e5', 'g2g4'];
    const [best] = await engine.search({ moves, candidates: 3, nodes: 20_000, longest: 1000 });
    expect(best.move).toBe('d8h4');
    expect(best.score).toBeGreaterThan(9000);

    const doomed = nodeEngine();
    const answer = doomed.search({ moves: [], candidates: 1, nodes: 50_000_000, longest: 60_000 });
    doomed.close();
    await expect(answer).rejects.toThrow('engine');
  });

  it('writes moves the way it reads them', () => {
    expect(toUci(fromUci('e7e8q'))).toBe('e7e8q');
    expect(toUci(fromUci('g1f3'))).toBe('g1f3');
  });
});

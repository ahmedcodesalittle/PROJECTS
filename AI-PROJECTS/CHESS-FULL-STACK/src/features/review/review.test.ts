import { Chess, type Move } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { nodeEngine } from '@/features/bots/testEngine';
import { type Turn, newGame, play, positionOf } from '@/features/game/game';
import { seededRandom } from '@/lib/random';
import { type Reading, read, winChance } from './reading';
import { tellStory } from './story';
import { type BranchNode, branchRoot, grow, layOut, next, previous, prune, rename, trunkId, turnsTo } from './tree';
import { cost, turningPoints } from './turningPoints';

const reading = (score: number): Reading => ({ score, line: [], second: null });

/** Scores for White after each move, turned into readings for whoever is to move. */
const readingsFor = (scores: number[]) => scores.map((score, ply) => reading(ply % 2 ? -score : score));

function played(sans: string): { turns: Turn[]; moves: Move[] } {
  const chess = new Chess();
  const moves = sans.split(' ').map((san) => chess.move(san));
  return { moves, turns: moves.map(({ from, to, promotion }) => ({ from, to, promotion })) };
}

describe('win chance', () => {
  it('is even at zero, symmetrical, and certain at mate', () => {
    expect(winChance(0)).toBe(50);
    expect(winChance(300) + winChance(-300)).toBeCloseTo(100);
    expect(winChance(9_990)).toBeGreaterThan(99.9);
  });
});

describe('turning points', () => {
  it('ignores small slips', () => {
    expect(turningPoints(readingsFor([20, 10, 40, 0, 30, -20]))).toEqual([]);
  });

  it('keeps the three costliest, in the order they were played', () => {
    const points = turningPoints(readingsFor([0, -200, -200, -200, 200, 200, 200, -900, -900, -900, 0, 0, 0, -150]));
    expect(points).toHaveLength(3);
    expect(points.map(({ ply }) => ply)).toEqual([3, 6, 9]);
    points.forEach((point) => expect(cost(point)).toBeGreaterThanOrEqual(10));
  });

  it('counts one exchange once', () => {
    const points = turningPoints(readingsFor([0, -300, 300, -500, -500]));
    expect(points).toHaveLength(1);
  });
});

describe('the story of a real game', () => {
  it('finds the losing move and explains it', async () => {
    const engine = nodeEngine();
    const { turns, moves } = played('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#');
    const readings: Reading[] = [];
    for (let ply = 0; ply <= turns.length; ply++) readings.push(await read(engine, turns.slice(0, ply)));
    engine.close();

    const story = tellStory(moves, readings, { w: 'You', b: 'Viktor' });
    expect(story.opening).toBe('One moment decided this game.');
    expect(story.passages[0].heading).toBe('Move 3... Nf6');
    expect(story.passages[0].text).toContain('It allowed mate in one, Qxf7#.');
    expect(story.passages[0].text).toContain('You found the best reply.');
  }, 30_000);

  it('says so when nothing decided it', () => {
    const { moves } = played('e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7');
    const story = tellStory(moves, readingsFor(Array(11).fill(20)), { w: 'Asha', b: 'Ben' });
    expect(story.passages).toEqual([]);
    expect(story.opening).toMatch(/^No single move/);
  });
});

describe('the branch tree', () => {
  const { turns: trunk } = played('e4 e5 Nf3 Nc6 Bb5');
  const turn = (text: string) => ({ from: text.slice(0, 2), to: text.slice(2, 4) }) as Turn;

  it('follows the game when the same move is played again', () => {
    expect(grow(trunk, [], trunkId(2), turn('g1f3'), 'a')).toEqual({ nodes: [], id: 't3' });
  });

  it('reuses a branch, and can branch from a branch', () => {
    const first = grow(trunk, [], trunkId(2), turn('f1c4'), 'a');
    expect(grow(trunk, first.nodes, trunkId(2), turn('f1c4'), 'b')).toEqual({ nodes: first.nodes, id: 'a' });
    const second = grow(trunk, first.nodes, 'a', turn('g8f6'), 'b');
    const third = grow(trunk, second.nodes, 'a', turn('b8c6'), 'c');
    expect(turnsTo(trunk, third.nodes, 'c')).toEqual([trunk[0], trunk[1], turn('f1c4'), turn('b8c6')]);
    expect(branchRoot(third.nodes, 'b')?.id).toBe('a');
    expect(branchRoot(third.nodes, 'c')?.id).toBe('c');
    expect(next(trunk, third.nodes, 'a')).toBe('b');
    expect(previous(third.nodes, 'a')).toBe('t2');
    expect(prune(third.nodes, 'a')).toEqual([]);
    expect(prune(third.nodes, 'c').map(({ id }) => id)).toEqual(['a', 'b']);
    expect(rename(third.nodes, 'a', '  Quiet start ')[0].name).toBe('Quiet start');
  });

  it('never puts two moves in the same place', () => {
    const random = seededRandom('tree');
    for (let round = 0; round < 30; round++) {
      const nodes: BranchNode[] = [];
      for (let index = 0; index < 40; index++) {
        const parents = [...trunk.map((_, ply) => trunkId(ply)), ...nodes.map(({ id }) => id)];
        nodes.push({ id: `n${index}`, parent: parents[Math.floor(random() * parents.length)], turn: trunk[0] });
      }
      const placed = layOut(trunk.length, nodes);
      expect(placed).toHaveLength(trunk.length + 1 + nodes.length);
      expect(new Set(placed.map(({ column, row }) => `${column},${row}`)).size).toBe(placed.length);
    }
  });

  it('leaves the finished game untouched', () => {
    let game = newGame({ names: { w: 'A', b: 'B' }, minutes: null, turnBoard: false, bot: null }, 'g', 0);
    let position = positionOf(game);
    for (const step of trunk) {
      const after = play(game, position, step, 0);
      if (after) ({ game, position } = after);
    }
    const copy = structuredClone(game);
    grow(game.moves, [], trunkId(1), turn('c7c5'), 'a');
    turnsTo(game.moves, [], trunkId(3)).pop();
    expect(game).toEqual(copy);
  });
});

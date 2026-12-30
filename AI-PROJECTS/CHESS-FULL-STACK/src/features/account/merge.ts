import type { Game } from '@/features/game/game';
import type { Puzzle } from '@/features/puzzles/puzzles';
import { type BranchNode, prune } from '@/features/review/tree';

/** What-ifs as they travel between devices. */
export type Branches = { nodes: BranchNode[]; removed: string[] };

export const NO_BRANCHES: Branches = { nodes: [], removed: [] };

/** A game only ever grows, so the copy that got further is the right one. If they are level, the newer copy wins. */
export function mergeGames(older: Game, newer: Game): Game {
  if (Boolean(older.result) !== Boolean(newer.result)) return older.result ? older : newer;
  return older.moves.length > newer.moves.length ? older : newer;
}

/** Keeps every what-if from both sides, apart from those either side deleted. */
export function mergeBranches(older: Branches, newer: Branches): Branches {
  const renamed = new Map(newer.nodes.map((node) => [node.id, node]));
  const known = new Set(older.nodes.map(({ id }) => id));
  const removed = [...new Set([...older.removed, ...newer.removed])];
  // Parents still come before their children, which the tree relies on.
  const nodes = [...older.nodes.map((node) => renamed.get(node.id) ?? node), ...newer.nodes.filter(({ id }) => !known.has(id))];
  return { nodes: removed.reduce(prune, nodes), removed };
}

/** Every attempt moves the date on, so the later date is the later attempt. Retired puzzles stay retired. */
export function mergePuzzles(older: Puzzle, newer: Puzzle): Puzzle {
  if (older.streak === null || newer.streak === null) return older.streak === null ? older : newer;
  return older.due > newer.due ? older : newer;
}

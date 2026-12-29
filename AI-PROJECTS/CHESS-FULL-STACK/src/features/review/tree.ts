import type { Turn } from '@/features/game/game';

/**
 * The game is the trunk, with nodes t0, t1, t2 for the position after each move.
 * Every what-if is a chain of extra nodes that hangs off the trunk or off another what-if.
 */
export type BranchNode = {
  id: string;
  parent: string;
  turn: Turn;
  /** Only the first node of a branch carries a name. */
  name?: string;
};

export const trunkId = (ply: number) => `t${ply}`;
export const plyOnTrunk = (id: string) => (id[0] === 't' ? Number(id.slice(1)) : null);

const sameTurn = (a: Turn, b: Turn) => a.from === b.from && a.to === b.to && a.promotion === b.promotion;

export const childrenOf = (nodes: BranchNode[], id: string) => nodes.filter(({ parent }) => parent === id);

/** The branch nodes from the trunk down to this one, and where they leave the trunk. */
export function branchPath(nodes: BranchNode[], id: string): { from: number; chain: BranchNode[] } {
  const chain: BranchNode[] = [];
  let at = id;
  while (plyOnTrunk(at) === null) {
    const node = nodes.find((candidate) => candidate.id === at);
    if (!node) return { from: 0, chain: [] };
    chain.unshift(node);
    at = node.parent;
  }
  return { from: plyOnTrunk(at) ?? 0, chain };
}

export function turnsTo(trunk: Turn[], nodes: BranchNode[], id: string): Turn[] {
  const { from, chain } = branchPath(nodes, id);
  return [...trunk.slice(0, from), ...chain.map(({ turn }) => turn)];
}

/** Adds a move after a node, or finds it if it has been played there before. */
export function grow(trunk: Turn[], nodes: BranchNode[], parent: string, turn: Turn, newId: string) {
  const ply = plyOnTrunk(parent);
  if (ply !== null && trunk[ply] && sameTurn(trunk[ply], turn)) return { nodes, id: trunkId(ply + 1) };
  const known = childrenOf(nodes, parent).find((node) => sameTurn(node.turn, turn));
  if (known) return { nodes, id: known.id };
  return { nodes: [...nodes, { id: newId, parent, turn }], id: newId };
}

export function prune(nodes: BranchNode[], id: string): BranchNode[] {
  const doomed = new Set([id]);
  // Children always come after their parents, so one pass finds every descendant.
  nodes.forEach((node) => doomed.has(node.parent) && doomed.add(node.id));
  return nodes.filter((node) => !doomed.has(node.id));
}

export function rename(nodes: BranchNode[], id: string, name: string): BranchNode[] {
  return nodes.map((node) => (node.id === id ? { ...node, name: name.trim() || undefined } : node));
}

/** The node where the branch holding `id` begins: the first one, or the last to split from its siblings. */
export function branchRoot(nodes: BranchNode[], id: string): BranchNode | null {
  const { chain } = branchPath(nodes, id);
  for (let index = chain.length - 1; index > 0; index--) {
    if (childrenOf(nodes, chain[index].parent)[0].id !== chain[index].id) return chain[index];
  }
  return chain[0] ?? null;
}

export function next(trunk: Turn[], nodes: BranchNode[], id: string): string | null {
  const ply = plyOnTrunk(id);
  if (ply !== null) return ply < trunk.length ? trunkId(ply + 1) : null;
  return childrenOf(nodes, id)[0]?.id ?? null;
}

export function previous(nodes: BranchNode[], id: string): string | null {
  const ply = plyOnTrunk(id);
  if (ply !== null) return ply > 0 ? trunkId(ply - 1) : null;
  return nodes.find((node) => node.id === id)?.parent ?? null;
}

export type Placed = { id: string; parent: string | null; column: number; row: number };

/** Gives every node its own spot: the trunk along the top, and each branch on the first free row beneath its parent. */
export function layOut(trunkLength: number, nodes: BranchNode[]): Placed[] {
  const placed: Placed[] = Array.from({ length: trunkLength + 1 }, (_, ply) => ({
    id: trunkId(ply),
    parent: ply ? trunkId(ply - 1) : null,
    column: ply,
    row: 0,
  }));
  const spots = new Map(placed.map((spot) => [spot.id, spot]));
  const rows: [number, number][][] = [];

  const isFree = (row: number, start: number, end: number) =>
    (rows[row] ?? []).every(([from, to]) => end < from || start > to);

  function placeBranch(first: BranchNode, under: Placed) {
    const chain = [first];
    for (let child = childrenOf(nodes, first.id)[0]; child; child = childrenOf(nodes, child.id)[0]) chain.push(child);

    const start = under.column + 1;
    const end = under.column + chain.length;
    let row = under.row + 1;
    // The spot beside the start is kept clear too, so the joining curve never crosses another branch's dots.
    while (!isFree(row, start - 1, end)) row++;
    (rows[row] ??= []).push([start - 1, end]);

    chain.forEach((node, index) => {
      const spot = { id: node.id, parent: node.parent, column: start + index, row };
      placed.push(spot);
      spots.set(node.id, spot);
    });
    chain.forEach((node) => {
      const spot = spots.get(node.id);
      if (spot) childrenOf(nodes, node.id).slice(1).forEach((child) => placeBranch(child, spot));
    });
  }

  for (let ply = trunkLength; ply >= 0; ply--) {
    childrenOf(nodes, trunkId(ply)).forEach((node) => placeBranch(node, placed[ply]));
  }
  return placed;
}

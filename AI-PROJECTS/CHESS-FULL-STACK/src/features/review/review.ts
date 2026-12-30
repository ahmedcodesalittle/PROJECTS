import { mergeBranches } from '@/features/account/merge';
import { changing, database } from '@/lib/database';
import { announceEdit, noteEdit } from '@/lib/ledger';
import type { Reading } from './reading';
import type { BranchNode } from './tree';

/** Everything learned or tried after a game. Kept apart from the game itself, which never changes once it is over. */
export type Review = {
  gameId: string;
  /** One for each position of the game, filled in as the engine works through them. */
  readings: Reading[];
  /** The important positions have had a second, longer look. */
  complete: boolean;
  branches: BranchNode[];
  /** What-ifs that were deleted, by node. */
  removed: string[];
  /** Readings of positions in branches, by node. */
  branchReadings: Record<string, Reading>;
};

export const blankReview = (gameId: string): Review => ({
  gameId,
  readings: [],
  complete: false,
  branches: [],
  removed: [],
  branchReadings: {},
});

export async function loadReview(gameId: string): Promise<Review> {
  return { ...blankReview(gameId), ...(await (await database()).get('reviews', gameId)) };
}

export async function saveReview(review: Review): Promise<void> {
  const { gameId } = review;
  const branchesChanged = await changing(['reviews', 'ledger'], async (transaction) => {
    const reviews = transaction.objectStore('reviews');
    const saved = { ...blankReview(gameId), ...(await reviews.get(gameId)) };
    // What-ifs may have arrived from another device while this page was open.
    const { nodes, removed } = mergeBranches(
      { nodes: saved.branches, removed: saved.removed },
      { nodes: review.branches, removed: review.removed },
    );
    await reviews.put({ ...review, branches: nodes, removed });
    // Readings change constantly and can be worked out anywhere, so only the what-ifs are worth sending.
    const changed = JSON.stringify([nodes, removed]) !== JSON.stringify([saved.branches, saved.removed]);
    if (changed) await noteEdit(transaction, 'game', gameId);
    return changed;
  });
  if (branchesChanged) announceEdit();
}

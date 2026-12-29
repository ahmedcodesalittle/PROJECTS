import { database } from '@/lib/database';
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
  /** Readings of positions in branches, by node. */
  branchReadings: Record<string, Reading>;
};

export const blankReview = (gameId: string): Review => ({
  gameId,
  readings: [],
  complete: false,
  branches: [],
  branchReadings: {},
});

export async function loadReview(gameId: string): Promise<Review> {
  return (await (await database()).get('reviews', gameId)) ?? blankReview(gameId);
}

export async function saveReview(review: Review): Promise<void> {
  await (await database()).put('reviews', review);
}

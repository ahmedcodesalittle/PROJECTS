import { database } from '@/lib/database';
import { type Puzzle, isDue } from './puzzles';

export async function allPuzzles(): Promise<Puzzle[]> {
  return (await database()).getAllFromIndex('puzzles', 'due');
}

export async function savePuzzles(puzzles: Puzzle[]): Promise<void> {
  const transaction = (await database()).transaction('puzzles', 'readwrite');
  await Promise.all([...puzzles.map((puzzle) => transaction.store.put(puzzle)), transaction.done]);
}

export async function countDue(now: number): Promise<number> {
  return (await allPuzzles()).filter((puzzle) => isDue(puzzle, now)).length;
}

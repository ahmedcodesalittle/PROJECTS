import { changing, database } from '@/lib/database';
import { announceEdit, noteEdit, ownership } from '@/lib/ledger';
import { type Puzzle, isDue } from './puzzles';

export async function allPuzzles(): Promise<Puzzle[]> {
  const [puzzles, isOwn] = await Promise.all([(await database()).getAllFromIndex('puzzles', 'due'), ownership('puzzle')]);
  return puzzles.filter(({ id }) => isOwn(id));
}

export async function savePuzzles(puzzles: Puzzle[]): Promise<void> {
  if (puzzles.length === 0) return;
  await changing(['puzzles', 'ledger'], async (transaction) => {
    for (const puzzle of puzzles) {
      await transaction.objectStore('puzzles').put(puzzle);
      await noteEdit(transaction, 'puzzle', puzzle.id);
    }
  });
  announceEdit();
}

export async function countDue(now: number): Promise<number> {
  return (await allPuzzles()).filter((puzzle) => isDue(puzzle, now)).length;
}

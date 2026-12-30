import { type DBSchema, type IDBPDatabase, type IDBPTransaction, openDB } from 'idb';
import type { Game } from '@/features/game/game';
import type { Puzzle } from '@/features/puzzles/puzzles';
import type { Review } from '@/features/review/review';
import { type Entry, blankEntry } from './ledger';

export interface SidelineDB extends DBSchema {
  games: { key: string; value: Game; indexes: { startedAt: number } };
  reviews: { key: string; value: Review };
  puzzles: { key: string; value: Puzzle; indexes: { due: number } };
  ledger: { key: string; value: Entry };
  /** How far each account has read from the server, by kind. */
  bookmarks: { key: string; value: string };
}

export type Store = 'games' | 'reviews' | 'puzzles' | 'ledger' | 'bookmarks';
export type Changing = IDBPTransaction<SidelineDB, Store[], 'readwrite'>;

let connection: Promise<IDBPDatabase<SidelineDB>> | null = null;

export function database() {
  connection ??= openDB<SidelineDB>('sideline', 3, {
    async upgrade(db, from, _to, transaction) {
      if (from < 1) db.createObjectStore('games', { keyPath: 'id' }).createIndex('startedAt', 'startedAt');
      if (from < 2) {
        db.createObjectStore('reviews', { keyPath: 'gameId' });
        db.createObjectStore('puzzles', { keyPath: 'id' }).createIndex('due', 'due');
      }
      if (from < 3) {
        const ledger = db.createObjectStore('ledger', { keyPath: 'key' });
        db.createObjectStore('bookmarks');
        // Everything saved before there were accounts was a guest's.
        const [games, puzzles] = await Promise.all([
          transaction.objectStore('games').getAllKeys(),
          transaction.objectStore('puzzles').getAllKeys(),
        ]);
        await Promise.all([
          ...games.map((id) => ledger.put({ ...blankEntry('game', id, null), edits: 1 })),
          ...puzzles.map((id) => ledger.put({ ...blankEntry('puzzle', id, null), edits: 1 })),
        ]);
      }
    },
    // A tab left open on the old version must let go, or the new one waits forever.
    blocking: (_from, _to, event) => (event.target as IDBDatabase).close(),
  });
  return connection;
}

/** Everything done inside happens, or none of it does. */
export async function changing<Result>(stores: Store[], work: (transaction: Changing) => Promise<Result>): Promise<Result> {
  const transaction = (await database()).transaction(stores, 'readwrite');
  try {
    const result = await work(transaction);
    await transaction.done;
    return result;
  } catch (error) {
    transaction.done.catch(() => {});
    try {
      transaction.abort();
    } catch {
      // It had already failed by itself.
    }
    throw error;
  }
}

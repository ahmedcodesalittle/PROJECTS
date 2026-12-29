import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { Game } from '@/features/game/game';
import type { Puzzle } from '@/features/puzzles/puzzles';
import type { Review } from '@/features/review/review';

interface SidelineDB extends DBSchema {
  games: { key: string; value: Game; indexes: { startedAt: number } };
  reviews: { key: string; value: Review };
  puzzles: { key: string; value: Puzzle; indexes: { due: number } };
}

let connection: Promise<IDBPDatabase<SidelineDB>> | null = null;

export function database() {
  connection ??= openDB<SidelineDB>('sideline', 2, {
    upgrade(db, from) {
      if (from < 1) db.createObjectStore('games', { keyPath: 'id' }).createIndex('startedAt', 'startedAt');
      if (from < 2) {
        db.createObjectStore('reviews', { keyPath: 'gameId' });
        db.createObjectStore('puzzles', { keyPath: 'id' }).createIndex('due', 'due');
      }
    },
    // A tab left open on the old version must let go, or the new one waits forever.
    blocking: (_from, _to, event) => (event.target as IDBDatabase).close(),
  });
  return connection;
}

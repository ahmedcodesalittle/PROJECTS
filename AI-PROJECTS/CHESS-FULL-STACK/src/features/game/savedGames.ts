import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import type { Game } from './game';

interface SidelineDB extends DBSchema {
  games: { key: string; value: Game; indexes: { startedAt: number } };
}

let connection: Promise<IDBPDatabase<SidelineDB>> | null = null;

function database() {
  connection ??= openDB<SidelineDB>('sideline', 1, {
    upgrade(db) {
      db.createObjectStore('games', { keyPath: 'id' }).createIndex('startedAt', 'startedAt');
    },
  });
  return connection;
}

export async function saveGame(game: Game): Promise<void> {
  await (await database()).put('games', game);
}

/** Games saved before there were bots have none of these. */
const BEFORE_BOTS = { bot: null, said: [], drawOffered: false };

export async function loadGame(id: string): Promise<Game | undefined> {
  const saved = await (await database()).get('games', id);
  return saved && { ...BEFORE_BOTS, ...saved };
}

export async function latestUnfinished(): Promise<Game | null> {
  const transaction = (await database()).transaction('games');
  let cursor = await transaction.store.index('startedAt').openCursor(null, 'prev');
  while (cursor) {
    if (!cursor.value.result && cursor.value.moves.length > 0) return { ...BEFORE_BOTS, ...cursor.value };
    cursor = await cursor.continue();
  }
  return null;
}

const seenKey = (id: string) => `sideline:seen:${id}`;

/** Written every couple of seconds during a timed game. localStorage survives an abrupt close; an IndexedDB write might not. */
export function markSeen(id: string, now: number): void {
  try {
    localStorage.setItem(seenKey(id), String(now));
  } catch {
    // Storage is blocked or full. The clock then treats a long absence as thinking time.
  }
}

export function lastSeen(id: string): number | null {
  try {
    return Number(localStorage.getItem(seenKey(id))) || null;
  } catch {
    return null;
  }
}

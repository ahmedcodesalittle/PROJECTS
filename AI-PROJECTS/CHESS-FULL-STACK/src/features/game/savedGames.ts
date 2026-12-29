import { database } from '@/lib/database';
import type { Game } from './game';

export async function saveGame(game: Game): Promise<void> {
  await (await database()).put('games', game);
}

/** Games saved before there were bots have none of these. */
const BEFORE_BOTS = { bot: null, said: [], drawOffered: false };

export async function loadGame(id: string): Promise<Game | undefined> {
  const saved = await (await database()).get('games', id);
  return saved && { ...BEFORE_BOTS, ...saved };
}

/** Newest first. Games that never got a move are left out. */
export async function allGames(): Promise<Game[]> {
  const games = await (await database()).getAllFromIndex('games', 'startedAt');
  return games
    .filter(({ moves }) => moves.length > 0)
    .map((game) => ({ ...BEFORE_BOTS, ...game }))
    .reverse();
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

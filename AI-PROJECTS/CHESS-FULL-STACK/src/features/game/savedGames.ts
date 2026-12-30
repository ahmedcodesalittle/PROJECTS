import { mergeGames } from '@/features/account/merge';
import { changing, database } from '@/lib/database';
import { announceEdit, entryKey, noteEdit, ownership } from '@/lib/ledger';
import { currentOwner } from '@/lib/owner';
import type { Game } from './game';

const UNSAVED = 'sideline:unsaved';

/**
 * Written at once, before the database is asked, because the page may be closed the moment a game ends and a database
 * write still under way is then lost. Read back the next time anything here is opened.
 */
function writeAhead(game: Game) {
  try {
    localStorage.setItem(UNSAVED, JSON.stringify(game));
  } catch {
    // Storage is blocked or full. The database is still about to be told.
  }
}

function unsavedGame(): Game | null {
  try {
    return JSON.parse(localStorage.getItem(UNSAVED) ?? 'null');
  } catch {
    return null;
  }
}

function clearUnsaved({ id, moves, result }: Game) {
  const left = unsavedGame();
  // Another move may have been written since this one was sent on its way.
  const isThisOne = left?.id === id && left.moves.length === moves.length && Boolean(left.result) === Boolean(result);
  if (isThisOne) localStorage.removeItem(UNSAVED);
}

export async function saveGame(game: Game): Promise<void> {
  writeAhead(game);
  await changing(['games', 'ledger'], async (transaction) => {
    const games = transaction.objectStore('games');
    const saved = await games.get(game.id);
    // The same game may have gone further on another device since this page opened it.
    await games.put(saved ? mergeGames(saved, game) : game);
    await noteEdit(transaction, 'game', game.id);
  });
  clearUnsaved(game);
  announceEdit();
}

/** Finishes a save that a closing page cut short. */
export async function recoverUnsaved(): Promise<void> {
  const game = unsavedGame();
  if (game) await saveGame(game);
}

/** Games saved before there were bots have none of these. */
const BEFORE_BOTS = { bot: null, said: [], drawOffered: false };

export async function loadGame(id: string): Promise<Game | undefined> {
  await recoverUnsaved();
  const db = await database();
  const [saved, entry] = await Promise.all([db.get('games', id), db.get('ledger', entryKey('game', id))]);
  const somebodyElses = entry?.owner && entry.owner !== currentOwner();
  return saved && !somebodyElses ? { ...BEFORE_BOTS, ...saved } : undefined;
}

/** Newest first. Games that never got a move are left out. */
export async function allGames(): Promise<Game[]> {
  await recoverUnsaved();
  const [games, isOwn] = await Promise.all([(await database()).getAllFromIndex('games', 'startedAt'), ownership('game')]);
  return games
    .filter(({ id, moves }) => isOwn(id) && moves.length > 0)
    .map((game) => ({ ...BEFORE_BOTS, ...game }))
    .reverse();
}

export async function latestUnfinished(): Promise<Game | null> {
  await recoverUnsaved();
  const isOwn = await ownership('game');
  const transaction = (await database()).transaction('games');
  let cursor = await transaction.store.index('startedAt').openCursor(null, 'prev');
  while (cursor) {
    const game = cursor.value;
    if (!game.result && game.moves.length > 0 && isOwn(game.id)) return { ...BEFORE_BOTS, ...game };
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

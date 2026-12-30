import type { Game } from '@/features/game/game';
import { lastSeen, markSeen, recoverUnsaved } from '@/features/game/savedGames';
import type { Puzzle } from '@/features/puzzles/puzzles';
import { blankReview } from '@/features/review/review';
import { type Changing, changing, database } from '@/lib/database';
import { type Entry, type Kind, blankEntry, entryKey, isUnsent } from '@/lib/ledger';
import { type Branches, NO_BRANCHES, mergeBranches, mergeGames, mergePuzzles } from './merge';

export type Sent = { id: string; version: number };
export type GameRow = Sent & { game: Game; branches: Branches; saved_at: string };
export type PuzzleRow = Sent & { puzzle: Puzzle; saved_at: string };

/** The server, seen from here. Both kinds of fetching return rows oldest change first. */
export type Remote = {
  gamesSince: (moment: string, skip: number, most: number) => Promise<GameRow[]>;
  puzzlesSince: (moment: string, skip: number, most: number) => Promise<PuzzleRow[]>;
  /** Both return only what was accepted. Anything missing had changed on the server in the meantime. */
  saveGames: (rows: Omit<GameRow, 'saved_at'>[]) => Promise<Sent[]>;
  savePuzzles: (rows: Omit<PuzzleRow, 'saved_at'>[]) => Promise<Sent[]>;
};

const PAGE = 200;
const PARCEL = 40;
const BEGINNING = '1970-01-01T00:00:00Z';

/** Two devices saving at the same moment can finish out of order, so each visit looks back a little. */
const LOOK_BACK = 2 * 60 * 1000;

const ROUNDS = 4;

const same = (a: unknown, b: unknown) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

/** The database hands objects back with their keys in a different order. */
function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, inner]) => inner !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, inner]) => [key, sorted(inner)]),
  );
}

/** Brings the two sides level. Returns whether anything here changed. */
export async function syncRecords(remote: Remote, owner: string): Promise<boolean> {
  await recoverUnsaved();
  let arrived = false;
  for (let round = 0; round < ROUNDS; round++) {
    arrived = (await fetchAll(remote, owner)) || arrived;
    const refused = await sendAll(remote, owner);
    if (!refused) return arrived;
  }
  throw new Error('The account kept changing while it was being saved');
}

async function fetchAll(remote: Remote, owner: string): Promise<boolean> {
  const games = await fetchKind('game', owner, remote.gamesSince, takeGame);
  const puzzles = await fetchKind('puzzle', owner, remote.puzzlesSince, takePuzzle);
  return games || puzzles;
}

async function fetchKind<Row extends { saved_at: string }>(
  kind: Kind,
  owner: string,
  since: (moment: string, skip: number, most: number) => Promise<Row[]>,
  take: (row: Row, owner: string) => Promise<boolean>,
): Promise<boolean> {
  const bookmark = `${owner}:${kind}`;
  const reached = await (await database()).get('bookmarks', bookmark);
  const from = reached ? new Date(Date.parse(reached) - LOOK_BACK).toISOString() : BEGINNING;
  let arrived = false;
  let latest = reached;

  for (let skip = 0; ; skip += PAGE) {
    const rows = await since(from, skip, PAGE);
    for (const row of rows) arrived = (await take(row, owner)) || arrived;
    latest = rows.at(-1)?.saved_at ?? latest;
    if (rows.length < PAGE) break;
  }
  // Only now, so that a visit cut short starts again from where the last whole one ended.
  if (latest) await (await database()).put('bookmarks', latest, bookmark);
  return arrived;
}

/** Writes what came from the server, and notes whether this side still has something the server lacks. */
async function settle(transaction: Changing, entry: Entry, owner: string, version: number, level: boolean) {
  // The count of edits never goes down, or an edit made while another was being sent could be mistaken for it.
  const state = level ? { sent: entry.edits } : { edits: Math.max(entry.edits, entry.sent + 1) };
  await transaction.objectStore('ledger').put({ ...entry, owner, version, ...state });
}

async function takeGame({ id, game, branches, version }: GameRow, owner: string): Promise<boolean> {
  return changing(['games', 'reviews', 'ledger'], async (transaction) => {
    const entry = (await transaction.objectStore('ledger').get(entryKey('game', id))) ?? blankEntry('game', id, owner);
    if (entry.owner === owner && entry.version >= version) return false;

    const [saved, savedReview] = await Promise.all([
      transaction.objectStore('games').get(id),
      transaction.objectStore('reviews').get(id),
    ]);
    const review = { ...blankReview(id), ...savedReview };
    const here: Branches = { nodes: review.branches, removed: review.removed };
    const merged = saved ? mergeGames(game, saved) : game;
    const together = mergeBranches(branches, here);

    await transaction.objectStore('games').put(merged);
    if (!same(together, here)) {
      await transaction.objectStore('reviews').put({ ...review, branches: together.nodes, removed: together.removed });
    }
    await settle(transaction, entry, owner, version, same(merged, game) && same(together, branches));

    // Time spent away counts as thinking unless the clock knows when the game was last open. Here it never was.
    if (!merged.result && merged.clock && !lastSeen(id)) markSeen(id, Date.now());
    return !saved || !same(merged, saved) || !same(together, here);
  });
}

async function takePuzzle({ id, puzzle, version }: PuzzleRow, owner: string): Promise<boolean> {
  return changing(['puzzles', 'ledger'], async (transaction) => {
    const entry = (await transaction.objectStore('ledger').get(entryKey('puzzle', id))) ?? blankEntry('puzzle', id, owner);
    if (entry.owner === owner && entry.version >= version) return false;
    const saved = await transaction.objectStore('puzzles').get(id);
    const merged = saved ? mergePuzzles(puzzle, saved) : puzzle;
    await transaction.objectStore('puzzles').put(merged);
    await settle(transaction, entry, owner, version, same(merged, puzzle));
    return !saved || !same(merged, saved);
  });
}

/** Everything of this account's that the server has not seen. Games without a move are not worth keeping yet. */
async function unsent(owner: string) {
  const transaction = (await database()).transaction(['games', 'reviews', 'puzzles', 'ledger']);
  const entries = (await transaction.objectStore('ledger').getAll()).filter((entry) => entry.owner === owner && isUnsent(entry));
  const games: { entry: Entry; row: Omit<GameRow, 'saved_at'> }[] = [];
  const puzzles: { entry: Entry; row: Omit<PuzzleRow, 'saved_at'> }[] = [];

  for (const entry of entries) {
    const { id, version } = entry;
    if (entry.kind === 'puzzle') {
      const puzzle = await transaction.objectStore('puzzles').get(id);
      if (puzzle) puzzles.push({ entry, row: { id, version, puzzle } });
      continue;
    }
    const game = await transaction.objectStore('games').get(id);
    if (!game || game.moves.length === 0) continue;
    const review = await transaction.objectStore('reviews').get(id);
    const branches = review ? { nodes: review.branches, removed: review.removed ?? [] } : NO_BRANCHES;
    games.push({ entry, row: { id, version, game, branches } });
  }
  return { games, puzzles };
}

export async function countUnsent(owner: string): Promise<number> {
  return (await unsent(owner)).games.length;
}

/** Returns whether anything was refused, which means there is something newer to fetch first. */
async function sendAll(remote: Remote, owner: string): Promise<boolean> {
  const { games, puzzles } = await unsent(owner);
  const gamesRefused = await send(games, remote.saveGames);
  const puzzlesRefused = await send(puzzles, remote.savePuzzles);
  return gamesRefused || puzzlesRefused;
}

async function send<Row>(waiting: { entry: Entry; row: Row }[], save: (rows: Row[]) => Promise<Sent[]>): Promise<boolean> {
  let refused = false;
  for (let start = 0; start < waiting.length; start += PARCEL) {
    const parcel = waiting.slice(start, start + PARCEL);
    const accepted = new Map((await save(parcel.map(({ row }) => row))).map(({ id, version }) => [id, version]));
    await changing(['ledger'], async (transaction) => {
      const ledger = transaction.objectStore('ledger');
      for (const { entry } of parcel) {
        const version = accepted.get(entry.id);
        const now = await ledger.get(entry.key);
        // Anything changed while this was on its way stays unsent.
        if (version !== undefined && now) await ledger.put({ ...now, version, sent: entry.edits });
      }
    });
    refused ||= accepted.size < parcel.length;
  }
  return refused;
}

/** Games and puzzles saved in this browser by nobody in particular. */
async function guestEntries(): Promise<Entry[]> {
  const transaction = (await database()).transaction(['games', 'ledger']);
  const entries = (await transaction.objectStore('ledger').getAll()).filter(({ owner }) => owner === null);
  const started = new Set((await transaction.objectStore('games').getAll()).filter(({ moves }) => moves.length > 0).map(({ id }) => id));
  return entries.filter(({ kind, id }) => kind === 'puzzle' || started.has(id));
}

export async function countGuestGames(): Promise<number> {
  return (await guestEntries()).filter(({ kind }) => kind === 'game').length;
}

/** Gives a guest's games to an account. A second try finds nothing left to give, so nothing is ever added twice. */
export async function adoptGuestGames(owner: string): Promise<void> {
  const keys = (await guestEntries()).map(({ key }) => key);
  await changing(['ledger'], async (transaction) => {
    for (const key of keys) {
      const entry = await transaction.objectStore('ledger').get(key);
      if (entry?.owner === null) await transaction.objectStore('ledger').put({ ...entry, owner, version: 0, edits: entry.sent + 1 });
    }
  });
}

/**
 * Takes an account's games out of this browser. Unless told otherwise, whatever the server has not got yet stays, out
 * of sight, until its owner signs in here again.
 */
export async function forgetAccount(owner: string, evenUnsent = false): Promise<void> {
  await changing(['games', 'reviews', 'puzzles', 'ledger', 'bookmarks'], async (transaction) => {
    const entries = await transaction.objectStore('ledger').getAll();
    for (const entry of entries) {
      if (entry.owner !== owner) continue;
      const game = entry.kind === 'game' && (await transaction.objectStore('games').get(entry.id));
      const worthKeeping = !game || game.moves.length > 0;
      if (isUnsent(entry) && worthKeeping && !evenUnsent) continue;
      await transaction.objectStore('ledger').delete(entry.key);
      if (entry.kind === 'puzzle') await transaction.objectStore('puzzles').delete(entry.id);
      else {
        await transaction.objectStore('games').delete(entry.id);
        await transaction.objectStore('reviews').delete(entry.id);
      }
    }
    await transaction.objectStore('bookmarks').delete(`${owner}:game`);
    await transaction.objectStore('bookmarks').delete(`${owner}:puzzle`);
  });
}

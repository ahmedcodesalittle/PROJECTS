import { type SupabaseClient, createClient } from '@supabase/supabase-js';
import { IDBFactory } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { as } from '../../../tests/standIn/database';
import { PUBLISHABLE_KEY, type StandIn, startStandIn } from '../../../tests/standIn/server';
import { type Game, type Turn, newGame } from '@/features/game/game';
import type { Puzzle } from '@/features/puzzles/puzzles';
import { supabaseRemote } from './remote';
import type { Remote } from './sync';

const TURNS: Turn[] = [
  { from: 'e2', to: 'e4' },
  { from: 'e7', to: 'e5' },
  { from: 'g1', to: 'f3' },
  { from: 'b8', to: 'c6' },
];

const options = { names: { w: 'You', b: 'Viktor' }, minutes: null, turnBoard: false, bot: { id: 'viktor', strength: 'normal', side: 'b' } } as const;

const game = (id: string, moves = 2, changes: Partial<Game> = {}): Game => ({
  ...newGame(options, id, 1000),
  moves: TURNS.slice(0, moves),
  ...changes,
});

const puzzle = (id: string, streak: number | null, due: number) => ({ id, gameId: 'g', turns: [], streak, due }) as unknown as Puzzle;

let standIn: StandIn;
beforeAll(async () => {
  standIn = await startStandIn();
}, 60_000);
afterAll(() => standIn.close());

let people = 0;
async function person(): Promise<{ id: string; client: SupabaseClient; remote: Remote }> {
  const client = createClient(standIn.url, PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { data } = await client.auth.signUp({ email: `player${++people}@example.com`, password: 'a long password' });
  if (!data.user) throw new Error('No account');
  return { id: data.user.id, client, remote: supabaseRemote(client) };
}

/** A browser of its own: separate storage, and its own copy of every module that remembers something. */
async function device(owner: string | null = null) {
  const factory = new IDBFactory();
  const storage = new Map<string, string>();
  const localStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  };
  if (owner) storage.set('sideline:account', owner);
  const switchTo = () => {
    vi.stubGlobal('indexedDB', factory);
    vi.stubGlobal('localStorage', localStorage);
  };
  switchTo();
  vi.resetModules();
  const [sync, games, reviews, puzzles, owners] = await Promise.all([
    import('./sync'),
    import('@/features/game/savedGames'),
    import('@/features/review/review'),
    import('@/features/puzzles/savedPuzzles'),
    import('@/lib/owner'),
  ]);
  return { switchTo, storage, ...sync, ...games, ...reviews, ...puzzles, ...owners };
}

const ids = (games: Game[]) => games.map(({ id }) => id).sort();

describe('two devices', () => {
  let me: Awaited<ReturnType<typeof person>>;
  let laptop: Awaited<ReturnType<typeof device>>;
  let phone: Awaited<ReturnType<typeof device>>;

  beforeEach(async () => {
    me = await person();
    laptop = await device(me.id);
    phone = await device(me.id);
  });

  const syncOn = async (which: typeof laptop) => {
    which.switchTo();
    return which.syncRecords(me.remote, me.id);
  };

  it('share games, and say when something arrived', async () => {
    laptop.switchTo();
    await laptop.saveGame(game('one'));
    await laptop.saveGame(game('two', 4, { result: { winner: 'w', ending: 'resignation' } }));
    expect(await syncOn(laptop)).toBe(false);
    expect(await syncOn(phone)).toBe(true);
    expect(ids(await phone.allGames())).toEqual(['one', 'two']);
    expect(await syncOn(phone)).toBe(false);
  });

  it('do not send a game before its first move', async () => {
    laptop.switchTo();
    await laptop.saveGame(game('empty', 0));
    await syncOn(laptop);
    expect(await me.remote.gamesSince('1970-01-01T00:00:00Z', 0, 10)).toEqual([]);
  });

  it('keep whichever copy of a game got further, whoever saves last', async () => {
    laptop.switchTo();
    await laptop.saveGame(game('g', 1));
    await syncOn(laptop);
    await syncOn(phone);
    phone.switchTo();
    await phone.saveGame(game('g', 4));
    laptop.switchTo();
    await laptop.saveGame(game('g', 2));
    await syncOn(phone);
    await syncOn(laptop);
    await syncOn(phone);
    for (const which of [laptop, phone]) {
      which.switchTo();
      expect((await which.loadGame('g'))?.moves).toHaveLength(4);
    }
  });

  it('never let an unfinished copy replace a finished one', async () => {
    laptop.switchTo();
    await laptop.saveGame(game('g', 2));
    await syncOn(laptop);
    await syncOn(phone);
    laptop.switchTo();
    await laptop.saveGame(game('g', 2, { result: { winner: 'b', ending: 'resignation' } }));
    phone.switchTo();
    await phone.saveGame(game('g', 4));
    await syncOn(laptop);
    await syncOn(phone);
    expect((await phone.loadGame('g'))?.result?.winner).toBe('b');
  });

  it('keep every what-if from both, and leave deleted ones deleted', async () => {
    const node = (id: string, parent = 't1') => ({ id, parent, turn: { from: 'a7', to: 'a6' } as Turn });
    laptop.switchTo();
    await laptop.saveGame(game('g'));
    await laptop.saveReview({ ...laptop.blankReview('g'), branches: [node('a'), node('b', 'a')] });
    await syncOn(laptop);
    await syncOn(phone);

    phone.switchTo();
    const onPhone = await phone.loadReview('g');
    expect(onPhone.branches.map(({ id }) => id)).toEqual(['a', 'b']);
    await phone.saveReview({ ...onPhone, branches: [...onPhone.branches, node('c')] });
    laptop.switchTo();
    const onLaptop = await laptop.loadReview('g');
    await laptop.saveReview({ ...onLaptop, branches: [...onLaptop.branches.filter(({ id }) => id === 'a'), node('d')], removed: ['b'] });

    await syncOn(phone);
    await syncOn(laptop);
    await syncOn(phone);
    for (const which of [laptop, phone]) {
      which.switchTo();
      expect((await which.loadReview('g')).branches.map(({ id }) => id).sort()).toEqual(['a', 'c', 'd']);
    }
  });

  it('do not send anything when only the engine’s readings change', async () => {
    laptop.switchTo();
    await laptop.saveGame(game('g'));
    await syncOn(laptop);
    await laptop.saveReview({ ...laptop.blankReview('g'), readings: [{ score: 1, line: [], second: null }] });
    expect(await laptop.countUnsent(me.id)).toBe(0);
  });

  it('keep the later attempt at a puzzle', async () => {
    laptop.switchTo();
    await laptop.savePuzzles([puzzle('p', 0, 100), puzzle('q', 0, 100)]);
    await syncOn(laptop);
    await syncOn(phone);
    phone.switchTo();
    await phone.savePuzzles([puzzle('p', 2, 900), puzzle('q', null, 100)]);
    laptop.switchTo();
    await laptop.savePuzzles([puzzle('p', 1, 300), puzzle('q', 1, 300)]);
    await syncOn(phone);
    await syncOn(laptop);
    expect((await laptop.allPuzzles()).map(({ id, streak }) => [id, streak])).toEqual([['q', null], ['p', 2]]);
  });

  it('carry on after a visit that was cut short', async () => {
    laptop.switchTo();
    for (let index = 0; index < 5; index++) await laptop.saveGame(game(`g${index}`));
    await syncOn(laptop);
    phone.switchTo();
    const broken: Remote = { ...me.remote, puzzlesSince: () => Promise.reject(new Error('Lost signal')) };
    await expect(phone.syncRecords(broken, me.id)).rejects.toThrow('Lost signal');
    await syncOn(phone);
    expect(await phone.allGames()).toHaveLength(5);
  });

  it('recover a game that was still being saved when the page closed', async () => {
    laptop.switchTo();
    await laptop.saveGame(game('g', 1));
    laptop.storage.set('sideline:unsaved', JSON.stringify(game('g', 4)));
    await syncOn(laptop);
    expect(laptop.storage.has('sideline:unsaved')).toBe(false);
    const [row] = await me.remote.gamesSince('1970-01-01T00:00:00Z', 0, 10);
    expect(row.game.moves).toHaveLength(4);
  });

  it('keep a move made while the one before it was being sent', async () => {
    laptop.switchTo();
    await laptop.saveGame(game('g', 1));
    const slow: Remote = {
      ...me.remote,
      async saveGames(rows) {
        await laptop.saveGame(game('g', 3));
        return me.remote.saveGames(rows);
      },
    };
    await laptop.syncRecords(slow, me.id);
    expect(await laptop.countUnsent(me.id)).toBe(1);
    await syncOn(laptop);
    const [row] = await me.remote.gamesSince('1970-01-01T00:00:00Z', 0, 10);
    expect(row.game.moves).toHaveLength(3);
  });

  it('read long histories a page at a time', async () => {
    laptop.switchTo();
    for (let index = 0; index < 230; index++) await laptop.saveGame(game(`g${index}`));
    await syncOn(laptop);
    await syncOn(phone);
    expect(await phone.allGames()).toHaveLength(230);
  });

  it('start the clock of a timed game when it is opened, not when it was left on the other device', async () => {
    laptop.switchTo();
    const clock = { w: 600_000, b: 600_000, running: 'w', since: 0 } as unknown as Game['clock'];
    await laptop.saveGame(game('timed', 2, { minutes: 10, clock }));
    await syncOn(laptop);
    await syncOn(phone);
    expect(phone.lastSeen('timed')).toBeGreaterThan(Date.now() - 5000);
  });
});

describe('a guest’s games', () => {
  it('are offered, and are added once however often that runs', async () => {
    const me = await person();
    const browser = await device();
    for (const id of ['one', 'two']) await browser.saveGame(game(id));
    await browser.savePuzzles([puzzle('p', 0, 1)]);
    browser.setOwner(me.id);
    expect(await browser.countGuestGames()).toBe(2);
    expect(await browser.allGames()).toEqual([]);

    await Promise.all([browser.adoptGuestGames(me.id), browser.adoptGuestGames(me.id)]);
    await Promise.all([browser.syncRecords(me.remote, me.id), browser.syncRecords(me.remote, me.id)]);
    await browser.adoptGuestGames(me.id);
    await browser.syncRecords(me.remote, me.id);

    expect(await browser.countGuestGames()).toBe(0);
    expect(ids(await browser.allGames())).toEqual(['one', 'two']);
    expect(ids((await me.remote.gamesSince('1970-01-01T00:00:00Z', 0, 10)).map((row) => row.game))).toEqual(['one', 'two']);
    expect(await me.remote.puzzlesSince('1970-01-01T00:00:00Z', 0, 10)).toHaveLength(1);
  });

  it('stay a guest’s if they are never added, even when played on after signing in', async () => {
    const me = await person();
    const browser = await device();
    await browser.saveGame(game('mine', 1));
    browser.setOwner(me.id);
    await browser.saveGame(game('mine', 2));
    await browser.syncRecords(me.remote, me.id);
    expect(await me.remote.gamesSince('1970-01-01T00:00:00Z', 0, 10)).toEqual([]);
    browser.setOwner(null);
    expect(await browser.allGames()).toHaveLength(1);
  });
});

describe('signing out', () => {
  it('takes the account’s games away and leaves the guest’s', async () => {
    const me = await person();
    const browser = await device();
    await browser.saveGame(game('guest'));
    browser.setOwner(me.id);
    await browser.saveGame(game('account'));
    await browser.syncRecords(me.remote, me.id);
    await browser.forgetAccount(me.id);
    browser.setOwner(null);
    expect(ids(await browser.allGames())).toEqual(['guest']);
    expect(await browser.loadGame('account')).toBeUndefined();

    browser.setOwner(me.id);
    await browser.syncRecords(me.remote, me.id);
    expect(ids(await browser.allGames())).toEqual(['account']);
  });

  it('hides what could not be sent, rather than losing it', async () => {
    const me = await person();
    const browser = await device(me.id);
    await browser.saveGame(game('unsent'));
    await browser.forgetAccount(me.id);
    browser.setOwner(null);
    expect(await browser.allGames()).toEqual([]);
    expect(await browser.loadGame('unsent')).toBeUndefined();
    browser.setOwner(me.id);
    expect(ids(await browser.allGames())).toEqual(['unsent']);
  });
});

describe('the database', () => {
  it('keeps strangers out', async () => {
    const [me, stranger] = [await person(), await person()];
    await me.remote.saveGames([{ id: 'secret', version: 0, game: game('secret'), branches: { nodes: [], removed: [] } }]);
    await me.client.from('profiles').upsert({ id: me.id, name: 'Fez' });

    expect(await stranger.remote.gamesSince('1970-01-01T00:00:00Z', 0, 10)).toEqual([]);
    expect((await stranger.client.from('profiles').select('name')).data).toEqual([]);
    const meddle = await as(standIn.db, 'authenticated', stranger.id, async (tx) => [
      (await tx.query(`update public.games set version = 99`)).affectedRows,
      (await tx.query(`delete from public.games`)).affectedRows,
      (await tx.query(`update public.profiles set name = 'Mine now'`)).affectedRows,
    ]);
    expect(meddle).toEqual([0, 0, 0]);
    await expect(
      as(standIn.db, 'authenticated', stranger.id, (tx) =>
        tx.query(`insert into public.games (owner, id, game, branches, version) values ($1, 'planted', '{}', '{}', 1)`, [me.id]),
      ),
    ).rejects.toThrow('row-level security');
  });

  it('shows nothing at all to somebody without an account', async () => {
    for (const work of ['select * from public.games', 'select * from public.profiles', `select * from public.save_games('[]')`]) {
      await expect(as(standIn.db, 'anon', null, (tx) => tx.query(work))).rejects.toThrow('permission denied');
    }
  });

  it('refuses a change made from an old version, or far too much at once', async () => {
    const { remote } = await person();
    const row = { id: 'g', version: 0, game: game('g'), branches: { nodes: [], removed: [] } };
    expect(await remote.saveGames([row])).toEqual([{ id: 'g', version: 1 }]);
    expect(await remote.saveGames([row])).toEqual([]);
    expect(await remote.saveGames([{ ...row, version: 1 }])).toEqual([{ id: 'g', version: 2 }]);
    const huge = { ...row, id: 'huge', game: game('huge', 1, { names: { w: 'x'.repeat(100_001), b: '' } }) };
    await expect(remote.saveGames([huge])).rejects.toThrow('check constraint');
  });

  it('deletes everything when the login goes', async () => {
    const me = await person();
    await me.remote.saveGames([{ id: 'g', version: 0, game: game('g'), branches: { nodes: [], removed: [] } }]);
    await me.client.from('profiles').upsert({ id: me.id, name: 'Fez' });
    await standIn.db.query('delete from auth.users where id = $1', [me.id]);
    const left = await standIn.db.query(
      `select id::text from public.profiles where id = $1 union all select id from public.games where owner = $1`,
      [me.id],
    );
    expect(left.rows).toEqual([]);
  });
});

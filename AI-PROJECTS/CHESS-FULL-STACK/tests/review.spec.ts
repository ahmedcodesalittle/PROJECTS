import { type Page, expect, test } from '@playwright/test';
import { Chess } from 'chess.js';

type Side = 'w' | 'b';
type Saved = { moves: string; bot?: Side | null; result?: { winner: Side | null; ending: string } | null };

async function tap(page: Page, square: string) {
  const box = await page.locator(`[data-cell="${square}"]`).first().boundingBox();
  if (!box) throw new Error(`${square} is not on screen`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function move(page: Page, from: string, to: string) {
  await tap(page, from);
  await tap(page, to);
}

/** Puts a game into the browser's storage as if it had been played there. */
async function save(page: Page, { moves, bot = 'b', result = null }: Saved) {
  const chess = new Chess();
  const turns = moves.split(' ').map((san) => {
    const { from, to, promotion } = chess.move(san);
    return promotion ? { from, to, promotion } : { from, to };
  });
  const names = { w: 'Asha', b: 'Ben' };
  if (bot) Object.assign(names, { [bot]: 'Viktor', [bot === 'w' ? 'b' : 'w']: 'You' });
  const game = {
    id: 'saved',
    startedAt: Date.now(),
    names,
    minutes: null,
    turnBoard: false,
    bot: bot && { id: 'viktor', strength: 'relaxed', side: bot },
    said: [],
    drawOffered: false,
    moves: turns,
    clock: null,
    result,
  };
  await page.goto('/games');
  await expect(page.getByRole('heading', { name: 'No games yet' })).toBeVisible();
  await page.evaluate(
    (value) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open('sideline');
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const transaction = request.result.transaction('games', 'readwrite');
          transaction.objectStore('games').put(value);
          transaction.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
    game,
  );
}

/** Lengths, in whole seconds, of every sound the page has started. The two tunes are the only long ones. */
const tunes = (page: Page) =>
  page.evaluate(() => (window as unknown as { heard: number[] }).heard.filter((seconds) => seconds > 2).map(Math.round));

const MISSED_MATE = 'e4 e5 Bc4 Nc6 Qh5 Nf6 d3 g6';
const YOU_RESIGNED = { winner: 'b', ending: 'resignation' } as const;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('sideline:arrived', '1');
    const heard: number[] = [];
    Object.assign(window, { heard });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...when) {
      heard.push(this.buffer?.duration ?? 0);
      return start.apply(this, when);
    };
  });
});

test.describe('the finale', () => {
  test('two players get confetti and the winning tune, whoever wins', async ({ page }) => {
    await save(page, { moves: 'f3 e5 g4', bot: null });
    await page.goto('/play/saved');
    await move(page, 'd8', 'h4');
    await expect(page.locator('canvas.confetti')).toBeAttached();
    expect(await tunes(page)).toEqual([3]);
    await expect(page.locator('canvas.confetti')).toHaveCount(0, { timeout: 6000 });
  });

  test('beating a bot gets the same', async ({ page }) => {
    await save(page, { moves: 'e4 e5 Bc4 Nc6 Qh5 Nf6' });
    await page.goto('/play/saved');
    await move(page, 'h5', 'f7');
    await expect(page.getByRole('heading', { name: 'You win' })).toBeVisible();
    await expect(page.locator('canvas.confetti')).toBeAttached();
    expect(await tunes(page)).toEqual([3]);
  });

  test('losing to a bot gets the trombone and no confetti', async ({ page }) => {
    await save(page, { moves: 'e4 e5' });
    await page.goto('/play/saved');
    await page.getByRole('button', { name: 'Resign' }).click();
    await page.getByRole('button', { name: 'Resign' }).click();
    await expect(page.getByRole('heading', { name: 'Viktor wins' })).toBeVisible();
    await expect.poll(() => tunes(page)).toEqual([4]);
    await expect(page.locator('canvas.confetti')).toHaveCount(0);
  });

  test('coming back to a finished game is quiet', async ({ page }) => {
    await save(page, { moves: 'f3 e5 g4 Qh4#', bot: null, result: { winner: 'b', ending: 'checkmate' } });
    await page.goto('/play/saved');
    await expect(page.getByRole('heading', { name: 'Ben wins' })).toBeVisible();
    await tap(page, 'a1');
    await page.waitForTimeout(500);
    await expect(page.locator('canvas.confetti')).toHaveCount(0);
    expect(await tunes(page)).toEqual([]);
  });
});

test('a finished game tells its story, and the mistake becomes a puzzle', async ({ page }) => {
  await save(page, { moves: MISSED_MATE, result: YOU_RESIGNED });
  await page.goto('/play/saved');
  await page.getByRole('link', { name: 'See where it turned' }).click();
  await expect(page.getByRole('progressbar')).toBeVisible();

  const passage = page.locator('.passage', { hasText: 'Move 4. d3' });
  await expect(passage).toContainText('You missed mate in one, Qxf7#.', { timeout: 30_000 });
  await passage.getByRole('button', { name: 'Watch it' }).click();
  await expect(page.locator('.steps-label')).toHaveText('4. d3', { timeout: 8000 });

  await page.getByRole('link', { name: 'your puzzles' }).click();
  await expect(page.getByText('You played d3 here. Find something better.')).toBeVisible();
  await move(page, 'a2', 'a3');
  await expect(page.getByText('Not that one. Have another look.')).toBeVisible();
  await expect(page.locator('[data-square="a2"]')).toBeAttached();
  await move(page, 'h5', 'f7');
  await expect(page.getByText(/^Yes, Qxf7#\./)).toBeVisible();
  await page.getByRole('link', { name: 'See it in the game' }).click();
  await expect(page.locator('.steps-label')).toHaveText('3... Nf6');

  await page.goto('/puzzles');
  await expect(page.getByRole('heading', { name: 'Nothing to retry today' })).toBeVisible();
});

test('a second visit does not read the game again', async ({ page }) => {
  await save(page, { moves: MISSED_MATE, result: YOU_RESIGNED });
  await page.goto('/review/saved');
  await expect(page.locator('.passage').first()).toBeVisible({ timeout: 30_000 });
  const engine: string[] = [];
  page.on('request', (request) => request.url().includes('/engine/') && engine.push(request.url()));
  await page.reload();
  await expect(page.locator('.passage').first()).toBeVisible();
  expect(engine).toEqual([]);
});

test('what-ifs can be played, compared, renamed and deleted, and survive a reload', async ({ page }) => {
  await save(page, { moves: MISSED_MATE, result: YOU_RESIGNED });
  await page.goto('/review/saved?from=6');
  await page.getByRole('button', { name: 'Try another move from here' }).click();
  await move(page, 'h5', 'e5');
  await expect(page.locator('.steps-label')).toHaveText(/^4\.\.\. /, { timeout: 10_000 });

  await page.getByRole('button', { name: 'Compare', exact: true }).click();
  await expect(page.locator('.compare-side')).toHaveCount(2);
  await expect(page.locator('.compare-side').first()).toContainText('The game');
  await expect(page.locator('.compare-side dd').nth(3)).toHaveText(/%$/, { timeout: 10_000 });
  await page.getByRole('button', { name: 'Stop comparing' }).click();

  await page.getByRole('button', { name: 'Rename' }).click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Greedy queen');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Greedy queen' }).click();
  await expect(page.locator('.steps-label')).toHaveText('4. Qxe5+');

  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('button', { name: 'Greedy queen' })).toHaveCount(0);
  await expect(page.locator('.steps-label')).toHaveText('3... Nf6');
  await page.getByRole('button', { name: 'End of the game' }).click();
  await expect(page.locator('.steps-label')).toHaveText('4... g6');
});

test('every move of a what-if is described as it is played, and judged', async ({ page }) => {
  await save(page, { moves: MISSED_MATE, result: YOU_RESIGNED });
  await page.goto('/review/saved?from=7');
  const notes = page.getByRole('list', { name: 'Move by move' }).getByRole('listitem');
  await expect(notes).toHaveCount(1);
  await expect(notes.first()).toContainText('4. d3');
  await expect(notes.first()).toContainText('You missed mate in one, Qxf7#.', { timeout: 30_000 });

  await page.getByRole('button', { name: 'Back one move' }).click();
  await page.getByRole('button', { name: 'Try another move from here' }).click();
  await expect(page.getByText('In the game, you played d3 here.')).toBeVisible();

  await move(page, 'h5', 'e5');
  await expect(notes.filter({ hasText: '4. Qxe5+' })).toContainText('You took the pawn on e5 with the queen. Check.');
  await expect(notes.filter({ hasText: '4. Qxe5+' })).toContainText('Blunder');
  await expect(notes.first()).toContainText('4... Nxe5', { timeout: 10_000 });
  await expect(notes.first()).toContainText('Viktor took the queen on e5 with the knight.');
  await expect(notes.first()).toContainText('Viktor is well ahead.');

  await move(page, 'd2', 'd4');
  await expect(notes.first()).toContainText(/^5\.\.\. /, { timeout: 10_000 });
  await expect(notes).toHaveCount(2);
  await page.getByRole('button', { name: 'Show all 4 moves' }).click();
  await expect(notes).toHaveCount(4);
  await expect(notes.last()).toContainText('4. Qxe5+');
});

test('there is no help while a game is still being played', async ({ page }) => {
  await save(page, { moves: 'e4 e5' });
  await page.goto('/review/saved');
  await expect(page.getByRole('heading', { name: 'This game is still being played' })).toBeVisible();
  await expect(page.locator('.board-frame')).toHaveCount(0);
});

test('the moves can still be stepped through if the engine will not load', async ({ page }) => {
  await page.route('**/engine/*', (route) => route.abort());
  await save(page, { moves: MISSED_MATE, result: YOU_RESIGNED });
  await page.goto('/review/saved');
  await expect(page.getByRole('button', { name: 'Read it again' })).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.steps-label')).toHaveText('4. d3');
});

test('games are listed and filtered', async ({ page }) => {
  await save(page, { moves: MISSED_MATE, result: YOU_RESIGNED });
  await page.reload();
  await expect(page.getByRole('link', { name: /Viktor.*Lost by resignation.*4 moves/ })).toBeVisible();
  await page.locator('.choices label', { hasText: 'Won' }).click();
  await expect(page.getByText('No games match.')).toBeVisible();
  await page.locator('.choices label', { hasText: 'Lost' }).click();
  await page.getByLabel('Opponent').selectOption('ines');
  await expect(page.getByText('No games match.')).toBeVisible();
  await page.getByLabel('Opponent').selectOption('viktor');
  await expect(page.locator('.games-row')).toHaveCount(1);
});

for (const width of [360, 768, 1440]) {
  test(`the review fits at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await save(page, { moves: MISSED_MATE, result: YOU_RESIGNED });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(await overflow()).toBeLessThanOrEqual(0);
    await page.goto('/review/saved');
    await expect(page.locator('.passage').first()).toBeVisible({ timeout: 30_000 });
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
}

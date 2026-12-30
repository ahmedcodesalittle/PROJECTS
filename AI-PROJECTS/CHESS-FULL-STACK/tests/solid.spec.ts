import { type Page, expect, test } from '@playwright/test';
import { seenAt } from './sight';

// Without a graphics card, Chrome draws all of this on the processor.
test.use({ viewport: { width: 960, height: 720 } });
test.setTimeout(150_000);

const solid = (page: Page) => page.locator('.board-view[data-stage="solid"]');

/** Frames are drawn by hand here, 48 milliseconds at a time in steps of 16, so slow software rendering does not count as a slow device. */
async function run(page: Page, milliseconds: number) {
  for (let passed = 0; passed < milliseconds; passed += 48) await page.clock.runFor(48);
}

async function until(page: Page, done: () => Promise<boolean>) {
  for (let round = 0; round < 200; round++) {
    if (await done()) return;
    await run(page, 64);
    await page.waitForTimeout(20);
  }
  throw new Error('It never happened');
}

async function seated(page: Page) {
  await until(page, async () => (await solid(page).count()) > 0);
  await run(page, 900);
}

async function startIn3D(page: Page) {
  await page.goto('/');
  await run(page, 100);
  await page.locator('form label', { hasText: 'Someone here' }).click();
  await page.getByLabel('Turn the board after each move').setChecked(false);
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.waitForURL(/\/play\//);
  await page.getByRole('button', { name: 'Switch to the 3D board' }).click();
  await seated(page);
}

async function boxOf(page: Page) {
  const box = await solid(page).boundingBox();
  if (!box) throw new Error('The board is not on screen');
  return box;
}

const played = (page: Page) => page.locator('.scoresheet');

async function byKeyboard(page: Page, ...moves: string[]) {
  for (const move of moves) {
    for (const square of [move.slice(0, 2), move.slice(2)]) {
      await page.locator(`[data-cell="${square}"]`).focus();
      await page.keyboard.press('Enter');
    }
    await run(page, 500);
  }
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-30T10:00:00') });
  await page.clock.pauseAt(new Date('2026-12-30T10:00:01'));
  await page.addInitScript(() => sessionStorage.setItem('sideline:arrived', '1'));
});

test('the 3D code is only fetched when somebody asks for it', async ({ page }) => {
  const scripts: Promise<number>[] = [];
  page.on('response', (response) => {
    if (/\.js/.test(response.url())) scripts.push(response.text().then((text) => (text.includes('WebGLRenderer') ? 1 : 0), () => 0));
  });
  await page.goto('/');
  await run(page, 300);
  await page.waitForLoadState('networkidle');
  expect((await Promise.all(scripts)).reduce((sum, each) => sum + each, 0)).toBe(0);
  await startIn3D(page);
  expect((await Promise.all(scripts)).reduce((sum, each) => sum + each, 0)).toBeGreaterThan(0);
});

test('pieces can be dragged, or picked and placed', async ({ page }) => {
  await startIn3D(page);
  const box = await boxOf(page);

  const pawn = seenAt('e2', box, { height: 0.62 });
  const landing = seenAt('e4', box, { height: 0.62 });
  await page.mouse.move(pawn.x, pawn.y);
  await page.mouse.down();
  await page.mouse.move(landing.x, landing.y, { steps: 5 });
  await page.mouse.up();
  await expect(played(page)).toContainText('e4');
  await run(page, 300);

  const theirs = seenAt('e7', box, { height: 0.62 });
  const target = seenAt('e5', box);
  await page.mouse.click(theirs.x, theirs.y);
  await expect(page.locator('[data-cell="e7"]')).toHaveAttribute('aria-selected', 'true');
  await page.mouse.click(target.x, target.y);
  await expect(played(page)).toContainText('e5');
});

test('a piece let go on a square it cannot reach goes back', async ({ page }) => {
  await startIn3D(page);
  const box = await boxOf(page);
  const pawn = seenAt('d2', box, { height: 0.62 });
  const tooFar = seenAt('d6', box, { height: 0.62 });
  await page.mouse.move(pawn.x, pawn.y);
  await page.mouse.down();
  await page.mouse.move(tooFar.x, tooFar.y, { steps: 5 });
  await page.mouse.up();
  await run(page, 300);
  await expect(played(page)).toHaveCount(0);
  // Still in hand, so it only needs somewhere to go.
  await page.locator('[data-cell="d4"]').focus();
  await page.keyboard.press('Enter');
  await expect(played(page)).toContainText('d4');
});

test('Black plays from the other side', async ({ page }) => {
  await startIn3D(page);
  await byKeyboard(page, 'e2e4');
  await page.getByRole('button', { name: 'Flip the board' }).click();
  await run(page, 1000);
  const box = await boxOf(page);
  const from = seenAt('c7', box, { height: 0.62, facing: 'b' });
  const to = seenAt('c5', box, { height: 0.62, facing: 'b' });
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await expect(played(page)).toContainText('c5');
});

test('the camera can be moved without moving a piece, and put back', async ({ page }) => {
  await startIn3D(page);
  const box = await boxOf(page);
  const empty = seenAt('d5', box);
  await page.mouse.move(empty.x, empty.y);
  await page.mouse.down();
  await page.mouse.move(empty.x + 120, empty.y - 60, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByRole('button', { name: 'Reset view' })).toBeVisible();
  await expect(played(page)).toHaveCount(0);

  // Two quick taps on an empty square do the same as the button.
  await page.mouse.click(empty.x, empty.y);
  await page.mouse.click(empty.x, empty.y);
  await expect(page.getByRole('button', { name: 'Reset view' })).toBeHidden();
  await run(page, 800);
  const pawn = seenAt('a2', box, { height: 0.62 });
  await page.mouse.click(pawn.x, pawn.y);
  await expect(page.locator('[data-cell="a2"]')).toHaveAttribute('aria-selected', 'true');
});

test('a game goes on across both boards, through a promotion', async ({ page }) => {
  await startIn3D(page);
  await byKeyboard(page, 'a2a4', 'b7b5', 'a4b5', 'a7a6', 'b5a6', 'c8b7', 'a6b7', 'h7h6');
  await page.locator('[data-cell="b7"]').focus();
  await page.keyboard.press('Enter');
  await page.locator('[data-cell="a8"]').focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').getByRole('button', { name: 'knight' }).click();
  await run(page, 700);
  await expect(played(page)).toContainText('bxa8=N');

  await page.getByRole('button', { name: 'Switch to the 2D board' }).click();
  await until(page, async () => (await page.locator('.board-view[data-stage="flat"]').count()) > 0);
  await expect(page.locator('canvas')).toHaveCount(0);
  await expect(page.getByRole('gridcell', { name: 'a8, White knight' })).toBeVisible();
});

test('checkmate ends the game in 3D too, and stays put after a reload', async ({ page }) => {
  await startIn3D(page);
  await byKeyboard(page, 'f2f3', 'e7e5', 'g2g4', 'd8h4');
  await run(page, 2000);
  await expect(page.getByRole('heading', { name: 'Black wins' })).toBeVisible();
  await page.reload();
  await seated(page);
  await expect(page.getByRole('heading', { name: 'Black wins' })).toBeVisible();
});

test('a slow device gets its flat board back, with the reason', async ({ page }) => {
  await startIn3D(page);
  await page.getByRole('button', { name: 'Flip the board' }).click();
  for (let round = 0; round < 16; round++) {
    // Ten frames a second.
    for (let frame = 0; frame < 9; frame++) await page.clock.fastForward(100);
    if (await page.getByText('The 3D board ran slowly').isVisible()) break;
    await page.getByRole('button', { name: 'Flip the board' }).click();
  }
  await expect(page.getByText('The 3D board ran slowly')).toBeVisible();
  await expect(page.locator('.board-view[data-stage="flat"] .board')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Switch to the 3D board' })).toBeVisible();
});

test('without WebGL the flat board stays and says why', async ({ page }) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      return kind.startsWith('webgl') ? null : (real as (...all: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof real;
  });
  await page.goto('/settings/appearance');
  await page.locator('.choices label', { hasText: '3D' }).click();
  await expect(page.getByText('This browser can’t draw in 3D')).toBeVisible();
  await expect(page.locator('.board-view .board')).toBeVisible();
});

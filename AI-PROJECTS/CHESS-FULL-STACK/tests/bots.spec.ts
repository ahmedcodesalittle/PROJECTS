import { type Page, expect, test } from '@playwright/test';

async function tap(page: Page, square: string) {
  const box = await page.locator(`[data-cell="${square}"]`).boundingBox();
  if (!box) throw new Error(`${square} is not on screen`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function choose(page: Page, ...labels: string[]) {
  for (const label of labels) await page.locator('form label', { hasText: label }).click();
}

async function start(page: Page) {
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.waitForURL(/\/play\//);
}

const movesPlayed = (page: Page) => page.locator('.scoresheet li span:not(:first-child):not(:empty)');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => sessionStorage.setItem('sideline:arrived', '1'));
});

for (const name of ['Viktor', 'Ines', 'Professor Adeyemi', 'Dev', 'Marguerite']) {
  test(`${name} greets you and answers your move`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto('/');
    await choose(page, name);
    await start(page);
    await expect(page.locator('.speech')).not.toBeEmpty();
    await tap(page, 'e2');
    await tap(page, 'e4');
    await expect(movesPlayed(page)).toHaveCount(2, { timeout: 8000 });
    await expect(page.locator('.board-frame')).toHaveAttribute('data-facing', 'w');
    expect(errors).toEqual([]);
  });
}

test('the bot opens when you take Black, and you cannot move its pieces', async ({ page }) => {
  await page.goto('/');
  await choose(page, 'Ines', 'Black');
  await expect(page.locator('.board-frame')).toHaveAttribute('data-facing', 'b');
  await start(page);
  await expect(movesPlayed(page)).toHaveCount(1, { timeout: 8000 });
  await tap(page, 'a2');
  await expect(page.locator('[data-target]')).toHaveCount(0);
  await tap(page, 'a7');
  await expect(page.locator('[data-target]')).not.toHaveCount(0);
});

test('the engine is only downloaded once a bot game starts', async ({ page }) => {
  const engine: string[] = [];
  page.on('request', (request) => request.url().includes('/engine/') && engine.push(request.url()));
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(engine).toEqual([]);
  await start(page);
  await tap(page, 'd2');
  await tap(page, 'd4');
  await expect(movesPlayed(page)).toHaveCount(2, { timeout: 8000 });
  expect(engine.length).toBeGreaterThan(0);
});

test('a reload while the bot is thinking does not lose the game', async ({ page }) => {
  await page.goto('/');
  await choose(page, 'Serious');
  await start(page);
  await tap(page, 'e2');
  await tap(page, 'e4');
  await page.waitForTimeout(120);
  await page.reload();
  await expect(movesPlayed(page)).toHaveCount(2, { timeout: 8000 });
});

test('the game carries on if the engine cannot load', async ({ page }) => {
  await page.route('**/engine/*', (route) => route.abort());
  await page.goto('/');
  await start(page);
  await tap(page, 'e2');
  await tap(page, 'e4');
  await expect(movesPlayed(page)).toHaveCount(2, { timeout: 12_000 });
});

test('draw offers get an answer, and resigning ends it', async ({ page }) => {
  await page.goto('/');
  await choose(page, 'Marguerite');
  await start(page);
  await tap(page, 'e2');
  await tap(page, 'e4');
  await expect(movesPlayed(page)).toHaveCount(2, { timeout: 8000 });
  const before = await page.locator('.speech').textContent();
  await page.getByRole('button', { name: 'Offer draw' }).click();
  await expect(page.locator('.speech')).not.toHaveText(before ?? '');
  await expect(page.getByRole('button', { name: 'Offer draw' })).toBeDisabled();
  await page.getByRole('button', { name: 'Resign' }).click();
  await expect(page.getByText('Resign this game?')).toBeVisible();
  await page.getByRole('button', { name: 'Resign' }).click();
  await expect(page.getByRole('heading', { name: 'Marguerite wins' })).toBeVisible();
  await page.getByRole('button', { name: 'Play again, swap sides' }).click();
  await expect(page.locator('.board-frame')).toHaveAttribute('data-facing', 'b');
  await expect(movesPlayed(page)).toHaveCount(1, { timeout: 8000 });
});

test('a guest can see Biscuit, but not choose him', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('radio', { name: /Marguerite/ })).toBeAttached();
  await expect(page.getByText('Only plays people with an account.')).toBeVisible();
  await expect(page.getByRole('radio', { name: /Biscuit/ })).toHaveCount(0);
});

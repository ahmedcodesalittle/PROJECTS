import { type Page, expect, test } from '@playwright/test';

const html = (page: Page) => page.locator('html');

async function move(page: Page, from: string, to: string) {
  for (const square of [from, to]) {
    const box = await page.locator(`[data-cell="${square}"]`).boundingBox();
    if (!box) throw new Error(`${square} is not on screen`);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
}

async function wear(page: Page, look: Record<string, unknown>) {
  await page.addInitScript((state) => {
    if (!localStorage.getItem('sideline:settings')) {
      localStorage.setItem('sideline:settings', JSON.stringify({ state, version: 0 }));
    }
  }, look);
}

async function startForTwo(page: Page) {
  await page.goto('/');
  await page.locator('form label', { hasText: 'Someone here' }).click();
  await page.getByLabel('Turn the board after each move').setChecked(false);
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.waitForURL(/\/play\//);
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('sideline:arrived', '1');
    const heard: number[] = [];
    const spoken: string[] = [];
    Object.assign(window, { heard, spoken });
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...when) {
      heard.push(this.buffer?.duration ?? 0);
      return start.apply(this, when);
    };
    window.speechSynthesis.speak = (utterance) => spoken.push(utterance.text);
  });
});

test('one click on a board wears it everywhere, from the first paint afterwards', async ({ page }) => {
  await page.goto('/settings/appearance');
  await page.locator('.theme-choice label', { hasText: 'Stone' }).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'stone');
  await expect(page.locator('.settings-page').getByRole('button', { name: /use|save/i })).toHaveCount(0);

  const pictures: string[] = [];
  page.on('request', (request) => /\/(pieces|boards)\//.test(request.url()) && pictures.push(request.url()));
  await page.goto('/', { waitUntil: 'networkidle' });
  await expect(html(page)).toHaveAttribute('data-theme', 'stone');
  expect(pictures.filter((url) => /wood|paper/.test(url))).toEqual([]);
});

test('a visit can begin on any page', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.removeItem('sideline:arrived'));
  for (const [path, words] of [
    ['/games', 'No games yet'],
    ['/puzzles', 'No puzzles yet'],
    ['/sign-in', 'Sign in'],
    ['/settings/account', 'Account'],
    ['/play/unknown', 'That game isn\'t on this device'],
    ['/credits', 'Credits'],
    ['/nowhere', 'There is no page here'],
  ]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: words, exact: true }).first()).toBeVisible();
    await expect(page.locator('.curtain')).toBeHidden();
  }
});

test('a visit can begin on the page with the board samples', async ({ page }) => {
  await page.addInitScript(() => sessionStorage.removeItem('sideline:arrived'));
  await page.goto('/settings/appearance');
  await expect(html(page)).not.toHaveAttribute('data-scene', 'loading');
  await page.locator('.theme-choice label', { hasText: 'Paper' }).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'paper');
});

test('dark mode can be chosen, or follow the device', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/settings/appearance');
  await expect(html(page)).toHaveAttribute('data-mode', 'light');
  await page.locator('.choices label', { hasText: 'Match my device' }).click();
  await expect(html(page)).toHaveAttribute('data-mode', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html(page)).toHaveAttribute('data-mode', 'light');
  await page.locator('.choices label', { hasText: /^Dark$/ }).click();
  await page.reload();
  await expect(html(page)).toHaveAttribute('data-mode', 'dark');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1e130c');
});

for (const [theme, seconds, fragments] of [
  ['wood', 0.75, 0],
  ['paper', 0.49, 2],
  ['stone', 0.91, 2],
] as const) {
  test(`${theme} has its own checkmate, and clears up after itself`, async ({ page }) => {
    await wear(page, { theme });
    await startForTwo(page);
    await move(page, 'f2', 'f3');
    await move(page, 'e7', 'e5');
    await move(page, 'g2', 'g4');
    await move(page, 'd8', 'h4');
    await expect(page.getByRole('heading', { name: 'Black wins' })).toBeVisible();
    const heard = await page.evaluate(() => (window as unknown as { heard: number[] }).heard);
    expect(heard.some((length) => Math.abs(length - seconds) < 0.06)).toBe(true);
    await expect(page.locator('[data-part="fragment"]')).toHaveCount(fragments);

    await page.getByRole('link', { name: 'See where it turned' }).click();
    await expect(page.locator('[data-part="fragment"]')).toHaveCount(fragments);
    await page.getByRole('button', { name: 'Back one move' }).click();
    await expect(page.locator('[data-part="fragment"]')).toHaveCount(0);
    await expect(page.locator('[data-piece="w-e1"] [data-part="body"]')).toHaveCSS('opacity', '1');
  });
}

test('accessibility settings take effect at once', async ({ page }) => {
  await page.goto('/settings/accessibility');
  await page.getByLabel('Reduce motion').check();
  await page.getByLabel('High-contrast board').check();
  await page.getByLabel('Larger move list').check();
  await page.getByLabel('Read moves aloud').check();
  await expect(html(page)).toHaveAttribute('data-motion', 'reduced');

  await startForTwo(page);
  const surface = page.locator('.board-plane .board-surface');
  expect(await surface.evaluate((element) => getComputedStyle(element).backgroundImage)).not.toContain('url');
  await move(page, 'g1', 'f3');
  await expect(page.locator('.scoresheet')).toHaveCSS('font-size', '21px');
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken))
    .toEqual(['White knight to f3.']);
});

test('the player’s name and piece show up in their games', async ({ page }) => {
  await page.goto('/settings/profile');
  await page.getByRole('textbox', { name: /^Name/ }).fill('Fez');
  await page.locator('.favourites label').first().click();
  await page.goto('/');
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.waitForURL(/\/play\//);
  await expect(page.locator('.table-near')).toContainText('Fez');
  await expect(page.locator('.table-near [data-art="white-king"]')).toBeVisible();
  await startForTwo(page);
  await expect(page.locator('.table-near')).toContainText('Fez');
});

test('sound settings mute, set the volume and preview', async ({ page }) => {
  await page.goto('/settings/sounds');
  await page.getByRole('button', { name: 'Hear a move and a check' }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { heard: number[] }).heard.length)).toBe(2);
  await page.getByRole('slider').fill('0.4');
  await page.getByLabel('Play sounds').uncheck();
  await expect(page.getByRole('button', { name: 'Hear a move and a check' })).toBeDisabled();
  await page.reload();
  await expect(page.getByLabel('Play sounds')).not.toBeChecked();
  await expect(page.getByRole('slider')).toHaveValue('0.4');
});

test('coordinates can sit inside the board or be turned off', async ({ page }) => {
  await wear(page, { coordinates: 'off' });
  await page.goto('/');
  await expect(page.locator('.files')).toBeHidden();
  await page.goto('/settings/appearance');
  await page.locator('.choices label', { hasText: 'Inside' }).click();
  await page.goto('/');
  await expect(page.locator('.files')).toBeVisible();
});

test('a long history is shown a page at a time', async ({ page }) => {
  await page.goto('/games');
  await expect(page.getByRole('heading', { name: 'No games yet' })).toBeVisible();
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const request = indexedDB.open('sideline');
        request.onsuccess = () => {
          const transaction = request.result.transaction('games', 'readwrite');
          for (let index = 0; index < 70; index++) {
            transaction.objectStore('games').put({
              id: `game-${index}`,
              startedAt: 1_700_000_000_000 + index * 60_000,
              names: { w: 'Asha', b: 'Ben' },
              minutes: null,
              turnBoard: true,
              moves: [{ from: 'e2', to: 'e4' }],
              clock: null,
              result: { winner: 'w', ending: 'resignation' },
            });
          }
          transaction.oncomplete = () => {
            request.result.close();
            resolve();
          };
        };
      }),
  );
  await page.reload();
  await expect(page.locator('.games-row')).toHaveCount(30);
  await page.getByRole('button', { name: 'Show 30 more' }).click();
  await page.getByRole('button', { name: 'Show 10 more' }).click();
  await expect(page.locator('.games-row')).toHaveCount(70);
  await expect(page.getByRole('button', { name: /^Show/ })).toHaveCount(0);
});

test('on a phone, settings are a list of separate pages', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Profile' })).toBeHidden();
  for (const name of ['Profile', 'Appearance', 'Sounds', 'Accessibility']) {
    await page.getByRole('navigation', { name: 'Settings' }).getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { name, level: 2 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.getByRole('link', { name: 'All settings' }).click();
  }
  await page.getByRole('link', { name: 'Credits' }).click();
  await expect(page.getByRole('heading', { name: 'Credits' })).toBeVisible();
});

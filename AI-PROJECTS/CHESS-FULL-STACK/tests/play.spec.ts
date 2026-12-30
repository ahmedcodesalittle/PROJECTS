import { type Page, expect, test } from '@playwright/test';

/** Where a square is on screen, whichever way the board faces. */
async function centre(page: Page, square: string) {
  const box = await page.locator(`[data-cell="${square}"]`).boundingBox();
  if (!box) throw new Error(`${square} is not on screen`);
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function tap(page: Page, square: string) {
  const { x, y } = await centre(page, square);
  await page.mouse.click(x, y);
}

async function drag(page: Page, from: string, to: string) {
  const start = await centre(page, from);
  const end = await centre(page, to);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move((start.x + end.x) / 2, (start.y + end.y) / 2, { steps: 4 });
  await page.mouse.move(end.x, end.y, { steps: 4 });
  await page.mouse.up();
}

async function playMoves(page: Page, moves: string[]) {
  for (const move of moves) {
    await tap(page, move.slice(0, 2));
    await tap(page, move.slice(2, 4));
    await expect(page.locator(`[data-square="${move.slice(2, 4)}"]`)).toBeAttached();
  }
}

async function start(page: Page, { clock = '10', turning = false } = {}) {
  await page.goto('/');
  await page.locator('label', { hasText: 'Someone here' }).click();
  await page.getByRole('textbox', { name: 'White' }).fill('Asha');
  await page.getByRole('textbox', { name: 'Black' }).fill('Ben');
  await page.locator('.choices label', { hasText: new RegExp(`^${clock}$`) }).click();
  await page.getByLabel('Turn the board after each move').setChecked(turning);
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.waitForURL(/\/play\//);
  await expect(page.locator('.pieces .piece')).toHaveCount(32);
}

test.beforeEach(async ({ page }, info) => {
  if (info.title.includes('loader')) return;
  await page.addInitScript(() => sessionStorage.setItem('sideline:arrived', '1'));
});

test('a game that has just ended is kept, however quickly the page is closed', async ({ page }) => {
  for (let round = 0; round < 5; round++) {
    await page.goto('/');
    await page.locator('form label', { hasText: 'Someone here' }).click();
    await page.getByRole('button', { name: 'Start game' }).click();
    await page.waitForURL(/\/play\//);
    await page.getByRole('button', { name: 'Resign' }).click();
    await page.getByRole('button', { name: 'Resign' }).click();
    await expect(page.getByRole('heading', { name: 'Black wins' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Black wins' })).toBeVisible();
  }
});

test('the loader plays once per visit and hands over to a playable board', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-scene', 'loading');
  await expect(page.locator('html')).not.toHaveAttribute('data-scene', { timeout: 4000 });
  await expect(page.locator('[data-square="e2"]')).toBeVisible();
  await page.reload();
  await expect(page.locator('html')).not.toHaveAttribute('data-scene', { timeout: 100 });
});

test('a key press skips the loader', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(150);
  await page.keyboard.press('Space');
  await expect(page.locator('html')).not.toHaveAttribute('data-scene', { timeout: 300 });
});

test('a full game ends in checkmate, and stays ended after a reload', async ({ page }) => {
  await start(page);
  await playMoves(page, ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
  await expect(page.getByRole('heading', { name: 'Ben wins' })).toBeVisible();
  await expect(page.getByText('Checkmate. 2 moves.')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Ben wins' })).toBeVisible();
  await tap(page, 'a2');
  await expect(page.locator('[data-target]')).toHaveCount(0);
});

test('pieces can be dragged, and an illegal drop goes back', async ({ page }) => {
  await start(page);
  await drag(page, 'e2', 'e5');
  await expect(page.locator('[data-square="e2"]')).toBeAttached();
  await drag(page, 'e2', 'e4');
  await expect(page.locator('[data-square="e4"]')).toBeAttached();
  await expect(page.locator('[data-square="e2"]')).toHaveCount(0);
});

test('a dragged piece stays under the pointer from both sides of the board', async ({ page }) => {
  await start(page);
  for (const side of ['w', 'b'] as const) {
    if (side === 'b') {
      await playMoves(page, ['e2e4']);
      await page.getByRole('button', { name: 'Flip the board' }).click();
      await page.waitForTimeout(800);
    }
    const from = side === 'w' ? 'b1' : 'b8';
    const to = await centre(page, side === 'w' ? 'c3' : 'c6');
    const origin = await centre(page, from);
    await page.mouse.move(origin.x, origin.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    const held = await page.locator(`[data-square="${from}"] .piece-upright`).boundingBox();
    expect(held && Math.abs(held.x + held.width / 2 - to.x)).toBeLessThan(3);
    expect(held && Math.abs(held.y + held.height / 2 - to.y)).toBeLessThan(3);
    await page.mouse.move(origin.x, origin.y);
    await page.mouse.up();
  }
});

test('pieces stay upright while the board turns', async ({ page }) => {
  await start(page);
  const lean = await page.evaluate(() => {
    const frame = document.querySelector<HTMLElement>('.board-frame');
    const degrees = (selector: string) =>
      Number.parseFloat(getComputedStyle(document.querySelector(selector) as Element).rotate) || 0;
    if (frame) frame.dataset.facing = 'b';
    document.body.getBoundingClientRect();
    document.getAnimations().forEach((animation) => {
      animation.pause();
      animation.currentTime = 200;
    });
    return degrees('.board-plane') + degrees('.piece-upright');
  });
  expect(Math.abs(lean)).toBeLessThan(1);
});

test('turning the board never makes the page scroll', async ({ page }) => {
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await start(page);
    const spill = await page.evaluate(() => {
      const root = document.documentElement;
      const before = [root.scrollWidth, root.scrollHeight];
      document.querySelector<HTMLElement>('.board-frame')!.dataset.facing = 'b';
      root.getBoundingClientRect();
      document.getAnimations().forEach((animation) => {
        animation.pause();
        animation.currentTime = 250;
      });
      return [root.scrollWidth - before[0], root.scrollHeight - before[1]];
    });
    expect(spill).toEqual([0, 0]);
  }
});

for (const [how, square] of [
  ['the square two along', 'g1'],
  ['the rook', 'h1'],
]) {
  test(`castling works by choosing ${how}`, async ({ page }) => {
    await start(page);
    await playMoves(page, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5']);
    await tap(page, 'e1');
    await expect(page.locator('[data-target="castle"]')).toHaveCount(2);
    await tap(page, square);
    await expect(page.locator('[data-square="g1"][data-piece="w-e1"]')).toBeAttached();
    await expect(page.locator('[data-square="f1"][data-piece="w-h1"]')).toBeAttached();
    await expect(page.locator('.scoresheet')).toContainText('O-O');
  });
}

test('the first move on the home board starts a game', async ({ page }) => {
  await page.goto('/');
  await drag(page, 'd2', 'd4');
  await page.waitForURL(/\/play\//);
  await expect(page.locator('[data-square="d4"]')).toBeAttached();
  await expect(page.locator('.scoresheet li')).toContainText('d4');
});

test('the whole game works from the keyboard', async ({ page }) => {
  await start(page, { turning: true });
  await page.locator('[data-cell="e2"]').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-square="e4"]')).toBeAttached();
  await expect(page.locator('p[aria-live]')).toContainText('White pawn to e4.');

  // From Black's side of the table, up means towards White.
  await expect(page.locator('.board-frame')).toHaveAttribute('data-facing', 'b');
  await page.locator('[data-cell="e7"]').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-square="e6"]')).toBeAttached();
});

test('the board turns, and taps still land on the right square', async ({ page }) => {
  await start(page, { turning: true });
  for (const [from, to] of [['e2', 'e4'], ['d7', 'd5'], ['e4', 'd5']]) {
    await tap(page, from);
    await tap(page, to);
    await page.waitForTimeout(1250);
  }
  await expect(page.locator('.board-frame')).toHaveAttribute('data-facing', 'b');
  await expect(page.locator('.captured-piece')).toHaveCount(1);
});

test('promotion asks which piece', async ({ page }) => {
  await start(page);
  await playMoves(page, ['a2a4', 'b7b5', 'a4b5', 'a7a6', 'b5a6', 'c8b7', 'a6b7', 'h7h6']);
  await tap(page, 'b7');
  await tap(page, 'a8');
  await page.getByRole('dialog').getByRole('button', { name: 'knight' }).click();
  await expect(page.locator('.scoresheet')).toContainText('bxa8=N');
});

test('the clock keeps time through a reload', async ({ page }) => {
  await start(page, { clock: '5' });
  await playMoves(page, ['e2e4']);
  await page.waitForTimeout(1500);
  await page.reload();
  const reading = page.getByRole('timer', { name: 'Ben' });
  await expect(reading).toHaveText(/^4:5[5-8]$/);
  await expect(page.getByRole('timer', { name: 'Asha' })).toHaveText('5:00');
});

test('running out of time ends the game', async ({ page }) => {
  await page.clock.install();
  await start(page, { clock: '5' });
  await playMoves(page, ['e2e4']);
  await page.clock.fastForward('05:01');
  await expect(page.getByRole('heading', { name: 'Asha wins' })).toBeVisible();
  await expect(page.getByText('Ben ran out of time. 1 move.')).toBeVisible();
});

test('draw offers and resignation need an answer', async ({ page }) => {
  await start(page, { clock: 'No clock' });
  await playMoves(page, ['e2e4']);
  await page.getByRole('button', { name: 'Offer draw' }).click();
  await expect(page.getByText('Asha, will you take a draw?')).toBeVisible();
  await page.getByRole('button', { name: 'Decline' }).click();
  await page.getByRole('button', { name: 'Resign' }).click();
  await page.getByRole('button', { name: 'Resign' }).click();
  await expect(page.getByRole('heading', { name: 'Asha wins' })).toBeVisible();
});

test('an unfinished game can be continued from the home page', async ({ page }) => {
  await start(page);
  await playMoves(page, ['e2e4', 'e7e5']);
  await page.getByRole('link', { name: 'Sideline' }).click();
  await page.getByRole('link', { name: /Continue Asha against Ben/ }).click();
  await expect(page.locator('[data-square="e5"]')).toBeAttached();
});

test('a link to someone else’s game explains itself', async ({ page }) => {
  await page.goto('/play/nowhere');
  await expect(page.getByRole('heading', { name: "That game isn't on this device" })).toBeVisible();
});

for (const width of [360, 390, 768, 1024, 1440]) {
  test(`nothing scrolls sideways at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.goto('/');
    expect(await overflow()).toBeLessThanOrEqual(0);
    await start(page);
    await playMoves(page, ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6', 'b5c6', 'd7c6', 'f3e5', 'd8d4']);
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
}

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('taps move pieces', async ({ page }) => {
    await start(page);
    for (const square of ['e2', 'e4', 'e7', 'e5']) {
      const { x, y } = await centre(page, square);
      await page.touchscreen.tap(x, y);
    }
    await expect(page.locator('[data-square="e5"]')).toBeAttached();
  });
});

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('the loader is still and checkmate is shown at once', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).not.toHaveAttribute('data-scene', { timeout: 3000 });
    await start(page);
    await playMoves(page, ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
    await expect(page.getByRole('heading', { name: 'Ben wins' })).toBeVisible({ timeout: 1500 });
  });
});

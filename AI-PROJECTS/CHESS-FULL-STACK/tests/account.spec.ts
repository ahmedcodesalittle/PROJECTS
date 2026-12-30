import { type Browser, type Page, expect, test } from '@playwright/test';

const STAND_IN = 'http://localhost:54329';

let people = 0;
const someone = () => `player-${Date.now()}-${test.info().workerIndex}-${++people}@example.com`;

const ready = () => sessionStorage.setItem('sideline:arrived', '1');

async function newDevice(browser: Browser) {
  const context = await browser.newContext();
  await context.addInitScript(ready);
  return context.newPage();
}

async function continueWithGoogle(page: Page, email: string, name = 'Asha Raman') {
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  // The sign-in page has an email box of its own.
  await expect(page.getByRole('heading', { name: 'Pretend Google' })).toBeVisible();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Name').fill(name);
  await page.getByRole('button', { name: 'Allow' }).click();
}

async function signIn(page: Page, email: string) {
  await page.goto('/sign-in');
  await continueWithGoogle(page, email);
  await expect(page.getByRole('link', { name: 'Your account' })).toBeVisible();
}

async function move(page: Page, from: string, to: string) {
  for (const square of [from, to]) {
    const box = await page.locator(`[data-cell="${square}"]`).first().boundingBox();
    if (!box) throw new Error(`${square} is not on screen`);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  }
}

/** Two people at one board, so nothing depends on a bot. */
async function playAndResign(page: Page, white: string) {
  await page.goto('/');
  await page.locator('form label', { hasText: 'Someone here' }).click();
  await page.getByRole('textbox', { name: 'White' }).fill(white);
  await page.getByLabel('Turn the board after each move').setChecked(false);
  await page.getByRole('button', { name: 'Start game' }).click();
  await page.waitForURL(/\/play\//);
  await move(page, 'e2', 'e4');
  await page.getByRole('button', { name: 'Resign' }).click();
  await page.getByRole('button', { name: 'Resign' }).click();
  await expect(page.getByRole('heading', { name: /wins/ })).toBeVisible();
}

async function savedToAccount(page: Page) {
  await page.goto('/settings/account');
  await expect(page.getByText('Your games are saved to your account.')).toBeVisible();
}

const rows = (page: Page) => page.locator('.games-row');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(ready);
});

test('a guest downloads nothing to do with accounts', async ({ page }) => {
  const scripts: Promise<string>[] = [];
  page.on('response', (response) => {
    if (/\.js/.test(response.url())) scripts.push(response.text().catch(() => ''));
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  expect((await Promise.all(scripts)).filter((text) => text.includes('code_challenge_method'))).toEqual([]);
});

test('signing in brings the guest’s games along, once, and shows them on another device', async ({ page, browser }) => {
  const email = someone();
  await playAndResign(page, 'Nila');
  await page.goto('/games');
  await page.getByRole('link', { name: 'Sign in' }).click();
  await continueWithGoogle(page, email);
  await expect(page).toHaveURL('/games');

  await expect(page.getByText('There is a game in this browser from before you signed in.')).toBeVisible();
  await expect(rows(page)).toHaveCount(0);
  await page.getByRole('button', { name: 'Add to my account' }).click();
  await expect(page.getByText('That game is in your account now.')).toBeVisible();
  await expect(rows(page)).toHaveCount(1);
  await page.reload();
  await expect(rows(page)).toHaveCount(1);
  await expect(page.getByText('from before you signed in')).toHaveCount(0);

  const phone = await newDevice(browser);
  await signIn(phone, email);
  await phone.goto('/games');
  await expect(rows(phone)).toHaveCount(1);
  await expect(rows(phone)).toContainText('Nila and Black');
  await rows(phone).click();
  await expect(phone.getByRole('heading', { name: 'Nila wins' })).toBeVisible();
  await phone.context().close();
});

test('a link to an account’s game works on a device that has never seen it', async ({ page, browser }) => {
  const email = someone();
  await signIn(page, email);
  await playAndResign(page, 'Omar');
  const address = page.url();
  await savedToAccount(page);

  const other = await newDevice(browser);
  await signIn(other, email);
  await other.goto(address);
  await expect(other.getByRole('heading', { name: 'Omar wins' })).toBeVisible();
  await other.context().close();
});

test('the name and piece come from Google first, then follow the player', async ({ page, browser }) => {
  const email = someone();
  await signIn(page, email);
  await page.goto('/settings/profile');
  const name = page.getByRole('textbox', { name: /^Name/ });
  await expect(name).toHaveValue('Asha');
  await name.fill('Asha the Bold');
  await page.locator('.favourites label').first().click();
  await expect(page.getByRole('link', { name: 'Your account' }).locator('[data-art="white-king"]')).toBeVisible();
  await page.waitForTimeout(1500);

  const phone = await newDevice(browser);
  await signIn(phone, email);
  await phone.goto('/settings/profile');
  await expect(phone.getByRole('textbox', { name: /^Name/ })).toHaveValue('Asha the Bold');
  await phone.context().close();
});

test('Biscuit plays people with an account', async ({ page }) => {
  await signIn(page, someone());
  await page.goto('/');
  await page.locator('.roster label', { hasText: 'Biscuit' }).click();
  await expect(page.getByText('Rated 100')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Strength' })).toHaveCount(0);
  await page.locator('.choices label', { hasText: 'Black' }).click();
  await page.getByRole('button', { name: 'Start game' }).click();
  await expect(page.locator('.scoresheet li span:nth-child(2)')).toHaveCount(1, { timeout: 15_000 });
  await expect(page.locator('.table-far')).toContainText('Biscuit');
});

test('signing out hides the account’s games and leaves the guest’s', async ({ page }) => {
  await playAndResign(page, 'Guest');
  const email = someone();
  await signIn(page, email);
  await playAndResign(page, 'Member');
  await savedToAccount(page);
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('link', { name: 'Sign in' }).first()).toBeVisible();
  await page.goto('/games');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('Guest and Black');

  await signIn(page, email);
  await page.goto('/games');
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page)).toContainText('Member and Black');
});

test('signing out everywhere ends the session on other devices', async ({ page, browser }) => {
  const email = someone();
  await signIn(page, email);
  const other = await newDevice(browser);
  await signIn(other, email);
  await page.goto('/settings/account');
  await page.getByRole('button', { name: 'Sign out everywhere' }).click();
  await expect(page).toHaveURL('/');

  // Its short-lived pass still has an hour to run. The next time that is renewed, it is over.
  await other.clock.install({ time: Date.now() + 2 * 3_600_000 });
  await other.goto('/settings/account');
  await expect(other.getByText('You’re playing as a guest.')).toBeVisible({ timeout: 10_000 });
  await other.context().close();
});

test('closing an account asks for the name, then deletes everything', async ({ page }) => {
  const email = someone();
  await signIn(page, email);
  await playAndResign(page, 'Gone');
  await savedToAccount(page);
  await page.getByRole('button', { name: 'Close my account' }).click();

  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all my games first' }).click();
  expect((await download).suggestedFilename()).toBe('sideline-games.pgn');
  await expect(page.getByText('One game downloaded.')).toBeVisible();

  const close = page.getByRole('button', { name: 'Close my account' });
  await expect(close).toBeDisabled();
  await page.getByRole('textbox', { name: 'Type Asha to confirm' }).fill('Asha');
  await close.click();
  await expect(page).toHaveURL('/');

  await signIn(page, email);
  await page.goto('/games');
  await expect(page.getByRole('heading', { name: 'No games yet' })).toBeVisible();
});

test('email and password work where they are turned on', async ({ page }) => {
  const email = someone();
  await page.goto('/sign-in?next=/settings/account');
  await page.getByRole('button', { name: 'Create an account' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('first password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(email)).toBeVisible();
  await page.getByLabel('New password').fill('second password');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Your password has been changed.')).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL('/');

  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('first password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('That email and password don’t match.')).toBeVisible();
  await page.getByLabel('Password').fill('second password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('link', { name: 'Your account' })).toBeVisible();
});

test('changing your mind at Google, or arriving with a bad code, says so', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByRole('button', { name: 'Continue with Google' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByText('You weren’t signed in, because Google was closed before it finished.')).toBeVisible();
  await page.goto('/auth/callback?code=made-up&next=//evil.example');
  await expect(page).toHaveURL(/localhost:\d+\/sign-in\?problem=failed$/);
});

test('when the server is out of reach, games are kept here and sent later', async ({ page, browser }) => {
  const email = someone();
  await signIn(page, email);
  await page.route(`${STAND_IN}/**`, (route) => route.abort());
  await playAndResign(page, 'Offline');
  await page.goto('/settings/account');
  await expect(page.getByText('The server can’t be reached.')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByText('One game hasn’t reached your account yet.')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Stay signed in' }).click();

  await page.unroute(`${STAND_IN}/**`);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Your games are saved to your account.')).toBeVisible();
  const other = await newDevice(browser);
  await signIn(other, email);
  await other.goto('/games');
  await expect(rows(other)).toContainText('Offline and Black');
  await other.context().close();
});

test('the server’s own doors are shut to strangers', async ({ request, baseURL }) => {
  expect((await request.delete('/api/account')).status()).toBe(403);
  expect((await request.delete('/api/account', { headers: { origin: 'https://evil.example' } })).status()).toBe(403);
  expect((await request.delete('/api/account', { headers: { origin: baseURL ?? '' } })).status()).toBe(401);
  expect((await request.get('/api/awake')).status()).toBe(401);
  expect((await request.get('/api/awake', { headers: { authorization: 'Bearer guess' } })).status()).toBe(401);
  expect((await request.get('/api/awake', { headers: { authorization: 'Bearer wake up' } })).status()).toBe(200);
});

for (const width of [360, 1440]) {
  test(`the account pages fit at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    await page.goto('/sign-in');
    expect(await overflow()).toBeLessThanOrEqual(0);
    await signIn(page, someone());
    await page.goto('/settings/account');
    await page.getByRole('button', { name: 'Close my account' }).click();
    const piece = await page.getByRole('link', { name: 'Your account' }).boundingBox();
    expect((piece?.x ?? 0) + (piece?.width ?? 0)).toBeLessThanOrEqual(width);
    expect(await overflow()).toBeLessThanOrEqual(0);
  });
}

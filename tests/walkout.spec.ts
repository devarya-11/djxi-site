import { test, expect, type Page } from '@playwright/test';

// A normal visitor: nothing in storage.
test.use({ storageState: { cookies: [], origins: [] } });

const overlay = (page: Page) => page.locator('#walkout');
const playing = (page: Page) =>
  page.evaluate(() => document.documentElement.classList.contains('walkout-on'));

test('a first visit plays the walk-out, then hands over to the hero', async ({ page }) => {
  await page.goto('/');
  await expect(overlay(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Skip intro' })).toBeVisible();
  // The name waits in its masks while the tunnel plays.
  await expect(page.locator('.hero')).toHaveClass(/hold/);
  // About four seconds end to end.
  await expect.poll(() => playing(page), { timeout: 7000 }).toBe(false);
  await expect(overlay(page)).toBeHidden();
  await expect(page.locator('.hero')).not.toHaveClass(/hold/);
  await expect(page.locator('.hero')).toHaveClass(/done/, { timeout: 3000 });
  // The page scrolls again.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe('hidden');
});

test('it plays on every visit to the homepage, including from the DJXI mark', async ({ page }) => {
  await page.goto('/');
  await expect(overlay(page)).toBeVisible();
  await page.reload();
  await expect(overlay(page)).toBeVisible();
  await page.goto('/?nointro');
  await page.goto('/about/');
  expect(await playing(page)).toBe(false);
  await page.getByRole('link', { name: 'DJXI, home' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(overlay(page)).toBeVisible();
});

for (const [how, act] of [
  ['the Skip intro button', (p: Page) => p.getByRole('button', { name: 'Skip intro' }).click()],
  ['a key press', (p: Page) => p.keyboard.press('Escape')],
  ['a scroll', (p: Page) => p.mouse.wheel(0, 400)],
] as const) {
  test(`${how} skips it`, async ({ page }) => {
    // The walk-out starts before the load event, so don't wait for it.
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(overlay(page)).toHaveClass(/live/);
    await act(page);
    await expect.poll(() => playing(page), { timeout: 1500 }).toBe(false);
    await expect(page.locator('.hero')).not.toHaveClass(/hold/);
  });
}

test('it does not play with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect(await playing(page)).toBe(false);
  await expect(overlay(page)).toBeHidden();
});

test('it does not play when arriving on a section link', async ({ page }) => {
  await page.goto('/#games');
  expect(await playing(page)).toBe(false);
  await expect(overlay(page)).toBeHidden();
});

test('it does not play on other pages', async ({ page }) => {
  await page.goto('/room/fixture-post/');
  await expect(overlay(page)).toHaveCount(0);
});

test('with JavaScript off, nothing covers the page', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(overlay(page)).toBeHidden();
  await expect(page.getByRole('link', { name: 'Skip to the contents' })).toBeVisible();
  await context.close();
});

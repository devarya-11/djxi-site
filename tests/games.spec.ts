import { test, expect, type Page } from '@playwright/test';

const gameRequests = (page: Page) => {
  const urls: string[] = [];
  page.on('request', (req) => {
    if (new URL(req.url()).pathname.startsWith('/games/')) urls.push(`${req.method()} ${req.url()}`);
  });
  return urls;
};

test('arrow keys, Home and End move between tabs', async ({ page }) => {
  await page.goto('/play/');
  const tabs = page.getByRole('tablist', { name: 'Games' }).getByRole('tab');
  const names = await tabs.allTextContents();
  expect(names.length).toBe(3);
  const first = tabs.nth(0);
  await first.focus();
  const expectSelected = async (i: number) => {
    await expect(tabs.nth(i)).toHaveAttribute('aria-selected', 'true');
    await expect(tabs.nth(i)).toBeFocused();
    await expect(tabs.nth(i)).toHaveAttribute('tabindex', '0');
    await expect(page.locator(`#${await tabs.nth(i).getAttribute('aria-controls')}`)).toBeVisible();
    await expect(page.locator('.stage > [role="tabpanel"]:visible')).toHaveCount(1);
  };
  await page.keyboard.press('ArrowDown');
  await expectSelected(1);
  await page.keyboard.press('ArrowRight');
  await expectSelected(2);
  await page.keyboard.press('ArrowDown');
  await expectSelected(0);
  await page.keyboard.press('ArrowUp');
  await expectSelected(2);
  await page.keyboard.press('Home');
  await expectSelected(0);
  await page.keyboard.press('End');
  await expectSelected(2);
  await page.keyboard.press('ArrowLeft');
  await expectSelected(1);
});

test('hosted games are not downloaded before Play', async ({ page }) => {
  test.setTimeout(60_000);
  const urls = gameRequests(page);
  await page.goto('/');
  // Visit everything a visitor might: scroll the whole page and open every tab.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 40));
    }
  });
  for (const tab of await page.getByRole('tab').all()) await tab.click();
  await page.waitForLoadState('networkidle');
  expect(urls).toEqual([]);
});

const hosted = [
  { title: 'Going Once', start: /New game/ },
  { title: 'UCL Draft', start: /Start your run/i },
];

for (const game of hosted) {
  test(`Play mounts ${game.title}, its start screen appears, Close removes it`, async ({ page }) => {
    test.setTimeout(60_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    const urls = gameRequests(page);
    await page.goto('/play/');
    await page.getByRole('tab', { name: new RegExp(game.title) }).click();
    const panel = page.getByRole('tabpanel', { name: new RegExp(game.title) });
    expect(urls).toEqual([]);

    const play = panel.getByRole('button', { name: `Play ${game.title}` });
    await play.click();
    const frame = panel.locator('iframe');
    await expect(frame).toHaveCount(1);
    await expect(frame).toHaveAttribute('title', game.title);
    expect(await frame.getAttribute('sandbox')).toBeNull();
    await expect(panel.getByRole('status')).toHaveText('Playing. Progress saves on this device.', {
      timeout: 30_000,
    });
    await expect(panel.frameLocator('iframe').getByText(game.start).first()).toBeVisible({ timeout: 30_000 });
    expect(urls.length).toBeGreaterThan(0);

    await panel.getByRole('button', { name: 'Close game' }).click();
    await expect(panel.locator('iframe')).toHaveCount(0);
    await expect(play).toBeVisible();
    await expect(play).toBeFocused();
  });
}

test('on a 390px screen, Play opens the full-screen sheet and Close empties it', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/play/');
  await page.getByRole('tab', { name: /UCL Draft/ }).click();
  const play = page.getByRole('button', { name: 'Play UCL Draft' });
  await play.click();
  const sheet = page.getByRole('dialog', { name: 'UCL Draft' });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('iframe')).toHaveCount(1);
  const box = await sheet.boundingBox();
  expect(Math.round(box!.width)).toBe(390);
  await expect(
    sheet
      .frameLocator('iframe')
      .getByText(/Start your run/i)
      .first(),
  ).toBeVisible({ timeout: 30_000 });
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toBeHidden();
  await expect(page.locator('#sheetBody iframe')).toHaveCount(0);
  await expect(play).toBeFocused();
});

test('a game that fails to load shows an inline error', async ({ page }) => {
  await page.route('**/games/going-once/', (route) =>
    route.request().method() === 'HEAD' ? route.fulfill({ status: 503 }) : route.continue(),
  );
  await page.goto('/play/');
  const panel = page.getByRole('tabpanel', { name: /Going Once/ });
  await panel.getByRole('button', { name: 'Play Going Once' }).click();
  await expect(panel.getByRole('alert')).toHaveText(
    "Going Once didn't load. Try again, or open it in a new tab.",
  );
  await expect(panel.locator('iframe')).toHaveCount(0);
});

test('every game has a new-tab link that works without JavaScript', async ({ page }) => {
  await page.goto('/play/');
  for (const href of ['/games/going-once/', '/games/ucl-draft/']) {
    await expect(page.locator(`a[href="${href}"][target="_blank"]`).first()).toBeAttached();
  }
});

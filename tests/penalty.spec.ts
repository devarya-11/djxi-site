import { test, expect, type Page } from '@playwright/test';

// The game is random. Pinning Math.random makes every shot predictable:
// 0.99 means the keeper never reads the shot and dives far right.
const pinRandom = (page: Page, value: number) =>
  page.addInitScript((v) => {
    Math.random = () => v;
  }, value);

async function openGame(page: Page) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/play/');
  await page.getByRole('tab', { name: /Penalty shootout/ }).click();
  const canvas = page.locator('#pk');
  await expect(canvas).toHaveAttribute('data-ready', 'true');
  // The tab switch crossfades with a view transition, and the page doesn't
  // take pointer input until it ends.
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => !(a.effect as KeyframeEffect | null)?.pseudoElement?.includes('view-transition')),
  );
  await canvas.scrollIntoViewIfNeeded();
  return canvas;
}

const score = async (page: Page) => ({
  goals: Number(await page.locator('#pkGoals').textContent()),
  streak: Number(await page.locator('#pkStreak').textContent()),
  best: Number(await page.locator('#pkBest').textContent()),
});

test('drag shots and a keyboard shot update the scoreboard, and scores persist', async ({ page }) => {
  test.setTimeout(60_000);
  await pinRandom(page, 0.99);
  const canvas = await openGame(page);
  await page.evaluate(() => localStorage.removeItem('djxi_game'));

  const box = (await canvas.boundingBox())!;
  const scale = box.width / 640;
  // The ball sits at (320, 390) in canvas units.
  const ball = { x: box.x + 320 * scale, y: box.y + 390 * scale };

  for (let shot = 1; shot <= 5; shot++) {
    await page.mouse.move(ball.x, ball.y);
    await page.mouse.down();
    await page.mouse.move(ball.x, ball.y + 100 * scale, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => score(page)).toEqual({ goals: shot, streak: shot, best: shot });
    // Wait for the ball to come back to the spot. The reset counts frames,
    // so on a slow machine it takes longer than any fixed wait.
    await expect(canvas).toHaveAttribute('data-state', 'aim', { timeout: 10_000 });
  }

  await canvas.focus();
  await page.keyboard.press('Space');
  await expect.poll(() => score(page)).toEqual({ goals: 6, streak: 6, best: 6 });
  await expect(page.locator('#pkCall')).not.toHaveText('Step up and take your shot.');

  await page.reload();
  await page.getByRole('tab', { name: /Penalty shootout/ }).click();
  await expect(page.locator('#pk')).toHaveAttribute('data-ready', 'true');
  expect(await score(page)).toEqual({ goals: 6, streak: 6, best: 6 });
});

test('a full-power shot can fly over the bar', async ({ page }) => {
  // 0.1 is under the 75% over-the-bar chance at full power.
  await pinRandom(page, 0.1);
  const canvas = await openGame(page);
  await canvas.focus();
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Space');
  await expect(page.locator('#pkCall')).toHaveText(
    /Skied it over the bar\.|Into row Z\.|Too much on it\. Over\./,
  );
  await expect(page.locator('#pkStreak')).toHaveText('0');
});

test('sound is off by default and the toggle reports its state', async ({ page }) => {
  await openGame(page);
  const sound = page.getByRole('button', { name: 'Sound' });
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
});

test('the penalty script only loads when its tab opens', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'script') scripts.push(r.url());
  });
  await page.goto('/play/');
  await page.waitForLoadState('networkidle');
  const before = scripts.length;
  await page.getByRole('tab', { name: /Penalty shootout/ }).click();
  await expect(page.locator('#pk')).toHaveAttribute('data-ready', 'true');
  expect(scripts.length).toBeGreaterThan(before);
});

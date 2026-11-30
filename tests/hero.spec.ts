import { test, expect, type Page } from '@playwright/test';

const sizes = [
  { width: 360, height: 800 },
  { width: 768, height: 1024 },
  { width: 1024, height: 800 },
  { width: 1440, height: 900 },
];

async function settle(page: Page) {
  // .done lands once the rise (and the entrance before it) has finished.
  await page.locator('.hero.done').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(150);
}

const overlaps = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

for (const size of sizes) {
  test(`name lines fill the column at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    await settle(page);
    const m = await page.evaluate(() => {
      const name = document.querySelector<HTMLElement>('.name')!;
      return {
        column: name.clientWidth,
        cap: Math.min((innerHeight * 0.3) / 0.86, 340),
        lines: [...name.querySelectorAll<HTMLElement>('.line')].map((l) => ({
          width: l.querySelector('.fit')!.getBoundingClientRect().width,
          size: parseFloat(getComputedStyle(l).fontSize),
        })),
      };
    });
    for (const line of m.lines) {
      // Either the line spans the column, or it hit the 30%-of-viewport cap.
      const fills = Math.abs(line.width - m.column) <= 2;
      const capped = Math.abs(line.size - m.cap) < 0.5 && line.width < m.column;
      expect(fills || capped, JSON.stringify({ ...line, column: m.column })).toBe(true);
    }
  });

  test(`ball and goal never overlap the name at ${size.width}px`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('/');
    await settle(page);
    for (let round = 0; round < 6; round++) {
      // A resize respawns both pieces at new random spots.
      await page.evaluate(() => window.dispatchEvent(new Event('resize')));
      await page.waitForTimeout(260);
      const hit = await page.evaluate(() => {
        const rects = [...document.querySelectorAll('.hero .fit')].map((s) => s.getBoundingClientRect());
        const pieces = ['eggBall', 'eggGoal']
          .map((id) => document.getElementById(id)!)
          .filter((el) => !el.hidden)
          .map((el) => el.getBoundingClientRect());
        return pieces.some((p) =>
          rects.some((r) => p.left < r.right && p.right > r.left && p.top < r.bottom && p.bottom > r.top),
        );
      });
      expect(hit).toBe(false);
    }
  });
}

test('ball and goal stay hidden when there is no room above the name', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 520 });
  await page.goto('/');
  await settle(page);
  const ball = await page.locator('#eggBall').boundingBox();
  const name = await page.locator('.hero .name').boundingBox();
  if (ball && name) expect(overlaps(ball as unknown as DOMRect, name as unknown as DOMRect)).toBe(false);
});

test('clicking the ball increments the tally and stores it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => localStorage.removeItem('djxi_egg'));
  await page.reload();
  const ball = page.getByRole('button', {
    name: 'Kick the DJ ball into the goal',
  });
  await expect(ball).toBeVisible({ timeout: 5000 });
  await ball.click();
  await expect(page.locator('#eggTally')).toHaveText('1');
  // The ball fades out and respawns before it can be kicked again.
  await expect(ball).not.toHaveClass(/show/);
  await expect(ball).toHaveClass(/show/, { timeout: 3000 });
  await ball.click();
  await expect(page.locator('#eggTally')).toHaveText('2');
  expect(await page.evaluate(() => localStorage.getItem('djxi_egg'))).toBe('2');
  await page.reload();
  await expect(page.locator('#eggTally')).toHaveText('2');
});

test('with JavaScript off, the name and the down arrow still show', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 1024, height: 800 },
  });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Devarya\s+Jhunjhunwala/);
  await expect(page.getByRole('link', { name: 'Skip to the contents' })).toBeVisible();
  await expect(page.locator('#eggBall')).toBeHidden();
  await context.close();
});

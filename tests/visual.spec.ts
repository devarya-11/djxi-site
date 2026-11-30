import { test, expect, type Page } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';

// Baselines are per platform (text rendering differs between macOS and
// Linux). Without baselines for this platform the suite skips rather than
// writing new ones silently; create them with `pnpm test:update-snapshots`
// (or the update-snapshots workflow for Linux).
const dir = 'tests/__snapshots__/visual.spec.ts';
const hasBaselines = existsSync(dir) && readdirSync(dir).some((f) => f.endsWith(`-${process.platform}.png`));
test.skip(
  !hasBaselines && !process.env.UPDATE_SNAPSHOTS,
  `No ${process.platform} visual baselines yet. Run pnpm test:update-snapshots.`,
);
test.use({ trace: 'off' });

// The shader depends on the GPU and the ball lands somewhere random, so hide
// both (the CSS gradient behind the shader stays). The fixed nav would
// overlap the section shots. Inline styles set from script aren't subject to
// the page's CSP, unlike an injected stylesheet.
const hideUnstable = (page: Page) =>
  page.evaluate(() =>
    document
      .querySelectorAll<HTMLElement>('.hero-gl, #eggBall, #eggGoal, #eggTally, .nav')
      .forEach((el) => el.style.setProperty('visibility', 'hidden', 'important')),
  );

const widths = [360, 768, 1024, 1440];

async function ready(page: Page, width: number, path = '/') {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width, height: 900 });
  await page.goto(path);
  if (path === '/') await page.locator('.hero.ready.done').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await hideUnstable(page);
}

for (const width of widths) {
  test(`hero at ${width}px`, async ({ page }) => {
    await ready(page, width);
    await expect(page.locator('.hero')).toHaveScreenshot(`hero-${width}.png`, {
      animations: 'disabled',
    });
  });

  test(`games poster at ${width}px`, async ({ page }) => {
    await ready(page, width, '/play/');
    const games = page.locator('#games');
    await games.scrollIntoViewIfNeeded();
    await page.locator('.fan.near').waitFor();
    await page
      .locator('.fan img')
      .first()
      .evaluate((img: HTMLImageElement) => img.decode());
    // The card labels switch to Newsreader once the fan is near; wait for it.
    await page.waitForFunction(() =>
      [...document.fonts].some((f) => f.family === 'Newsreader' && f.status === 'loaded'),
    );
    await expect(games).toHaveScreenshot(`games-${width}.png`, {
      animations: 'disabled',
    });
  });

  test(`real madrid room at ${width}px`, async ({ page }) => {
    await ready(page, width, '/room/');
    const room = page.locator('#room');
    await room.scrollIntoViewIfNeeded();
    await expect(room).toHaveScreenshot(`room-${width}.png`, {
      animations: 'disabled',
    });
  });
}

import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const widths = [360, 768, 1024, 1440];
const pages = [
  '/',
  '/about/',
  '/work/',
  '/cv/',
  '/projects/',
  '/play/',
  '/room/',
  '/contact/',
  '/this-page-does-not-exist/',
  '/room/fixture-post/',
];

async function axe(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  return results.violations.map(
    (v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
}

for (const path of pages) {
  for (const width of widths) {
    for (const motion of ['no-preference', 'reduce'] as const) {
      test(`axe: ${path} at ${width}px, motion ${motion}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: motion });
        await page.setViewportSize({ width, height: 900 });
        const res = await page.goto(path);
        if (path.startsWith('/this-page')) expect(res?.status()).toBe(404);
        // Let the entrance and the hero rise finish so contrast is checked on final colours.
        await page.waitForTimeout(motion === 'reduce' ? 200 : 2600);
        expect(await axe(page)).toEqual([]);
      });
    }
  }
}

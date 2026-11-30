import { test, expect } from '@playwright/test';
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

// Trace snapshots serialise the whole DOM, which forces skipped
// content-visibility subtrees to resolve their fonts. Measure untraced.
test.use({ trace: 'off' });

const KB = 1024;
const gz = (b: Buffer | string) => gzipSync(b, { level: 9 }).length;

test('main-site JS is 25 KB or less gzipped, CSS 20 KB or less', () => {
  const files = readdirSync('dist/_astro');
  const html = readFileSync('dist/index.html', 'utf8');
  const inlineJs = [...html.matchAll(/<script(?![^>]*ld\+json)[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => m[1])
    .join('');
  const js = files
    .filter((f) => f.endsWith('.js'))
    .reduce((sum, f) => sum + gz(readFileSync(`dist/_astro/${f}`)), gz(inlineJs));
  const css =
    gz([...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('')) +
    files.filter((f) => f.endsWith('.css')).reduce((sum, f) => sum + gz(readFileSync(`dist/_astro/${f}`)), 0);
  expect(js, `JS ${(js / KB).toFixed(1)} KB`).toBeLessThanOrEqual(25 * KB);
  expect(css, `CSS ${(css / KB).toFixed(1)} KB`).toBeLessThanOrEqual(20 * KB);
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1440, height: 900 },
]) {
  test(`first load is under 250 KB compressed at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const sizes: Promise<number>[] = [];
    const urls: string[] = [];
    page.on('response', (r) => {
      urls.push(new URL(r.url()).pathname);
      sizes.push(
        r
          .body()
          .then((b) => Math.min(b.length, gz(b)))
          .catch(() => 0),
      );
    });
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    const total = (await Promise.all(sizes)).reduce((a, b) => a + b, 0);
    expect(total, `${(total / KB).toFixed(1)} KB`).toBeLessThan(250 * KB);
    expect(urls.filter((u) => u.startsWith('/games/'))).toEqual([]);
    // Newsreader is only for post bodies and the poster cards further down.
    expect(urls.filter((u) => u.includes('newsreader'))).toEqual([]);
  });
}

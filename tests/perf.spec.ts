import { test, expect, type Page, type Route } from '@playwright/test';
import { readFileSync } from 'node:fs';

// Replays public/_headers the way Cloudflare Pages applies it: every matching
// rule's headers, same-named values joined with a comma (two CSPs both apply).
function headerRules() {
  const rules: { pattern: RegExp; headers: [string, string][] }[] = [];
  for (const line of readFileSync('dist/_headers', 'utf8').split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      const glob = line
        .trim()
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*');
      rules.push({ pattern: new RegExp(`^${glob}$`), headers: [] });
    } else {
      const i = line.indexOf(':');
      rules.at(-1)!.headers.push([line.slice(0, i).trim().toLowerCase(), line.slice(i + 1).trim()]);
    }
  }
  return rules;
}

async function withProductionHeaders(page: Page) {
  const rules = headerRules();
  await page.route('**/*', async (route: Route) => {
    const url = new URL(route.request().url());
    if (
      url.origin !== new URL(page.url() || 'http://localhost:4321').origin &&
      url.hostname !== 'localhost'
    ) {
      return route.continue();
    }
    const response = await route.fetch();
    const headers = { ...response.headers() };
    const added: Record<string, string[]> = {};
    for (const rule of rules) {
      if (!rule.pattern.test(url.pathname)) continue;
      for (const [k, v] of rule.headers) (added[k] ??= []).push(v);
    }
    for (const [k, v] of Object.entries(added)) headers[k] = v.join(', ');
    await route.fulfill({ response, headers });
  });
  await page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener('securitypolicyviolation', (e) =>
      (window as unknown as { __csp: string[] }).__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
}

const violations = (page: Page) =>
  Promise.all(
    page
      .frames()
      .map((f) => f.evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? []).catch(() => [])),
  ).then((all) => all.flat());

test('the site and both games run under the production headers with no CSP violations', async ({ page }) => {
  // Boots both game builds in turn (Going Once is 11 MB), so allow for a busy machine.
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await withProductionHeaders(page);
  const res = await page.goto('/');
  expect(res?.headers()['content-security-policy']).toContain("frame-ancestors 'self'");
  expect(res?.headers()['x-content-type-options']).toBe('nosniff');

  // Entrance, shader, ball, then tabs, penalty, reader: the main site's own scripts.
  await page.waitForTimeout(2500);
  const homeViolations = await violations(page);
  await page.goto('/play/');
  await page.getByRole('tab', { name: /Penalty shootout/ }).click();
  await expect(page.locator('#pk')).toHaveAttribute('data-ready', 'true');
  const gamesViolations = await violations(page);
  await page.goto('/room/');
  await page.getByRole('link', { name: 'Fixture post for tests' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Fixture post for tests' }).getByRole('heading', { level: 1 }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  expect([...homeViolations, ...gamesViolations, ...(await violations(page))]).toEqual([]);
  await page.goto('/play/');

  for (const game of [
    { title: 'Going Once', start: /New game/ },
    { title: 'UCL Draft', start: /Start your run/i },
  ]) {
    await page.getByRole('tab', { name: new RegExp(game.title) }).click();
    const panel = page.getByRole('tabpanel', { name: new RegExp(game.title) });
    await panel.getByRole('button', { name: `Play ${game.title}` }).click();
    await expect(panel.frameLocator('iframe').getByText(game.start).first()).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(1500);
    await panel.getByRole('button', { name: 'Close game' }).click();
  }
  expect(await violations(page)).toEqual([]);
});

test('hashed assets are cached for a year and games for an hour', async () => {
  const rules = headerRules();
  const cacheFor = (path: string) =>
    rules
      .filter((r) => r.pattern.test(path))
      .flatMap((r) => r.headers)
      .find(([k]) => k === 'cache-control')?.[1];
  expect(cacheFor('/_astro/archivo.abc123.woff2')).toBe('public, max-age=31536000, immutable');
  expect(cacheFor('/games/going-once/')).toBe('public, max-age=3600, must-revalidate');
});

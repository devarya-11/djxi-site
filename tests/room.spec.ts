import { test, expect } from '@playwright/test';
import site from '../src/content/site.json' with { type: 'json' };

const drafts = ['The double-pivot question', 'Why the press starts up front'];

test('drafts show as Coming soon and are not links', async ({ page }) => {
  await page.goto('/room/');
  for (const title of drafts) {
    const card = page.locator('.post', { hasText: title });
    await expect(card).toBeVisible();
    await expect(card.getByRole('link')).toHaveCount(0);
    await expect(card.locator('.post-meta')).toHaveText('Coming soon');
  }
});

test('a published post has its own page', async ({ page }) => {
  const res = await page.goto('/room/fixture-post/');
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture post for tests');
  await expect(page.locator('.r-meta time')).toHaveAttribute('datetime', '2026-01-01');
  await expect(page.locator('.pull')).toHaveCount(1);
  const font = await page
    .locator('.r-body p')
    .first()
    .evaluate((p) => getComputedStyle(p).fontFamily);
  expect(font).toMatch(/^Newsreader/);
  const ld = await page.locator('script[type="application/ld+json"]').textContent();
  expect(JSON.parse(ld!)['@type']).toBe('Article');
  await expect(page.getByRole('link', { name: 'Back to the Real Madrid Room' })).toHaveAttribute(
    'href',
    '/room/',
  );
});

test('a published post opens in the reader dialog and keeps its real URL', async ({ page }) => {
  await page.goto('/room/');
  const link = page.getByRole('link', { name: 'Fixture post for tests' });
  await expect(link).toHaveAttribute('href', '/room/fixture-post/');
  await link.click();
  const dialog = page.getByRole('dialog', { name: 'Fixture post for tests' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { level: 1 })).toHaveText('Fixture post for tests');
  await expect(dialog.getByRole('link', { name: 'Open as a page' })).toHaveAttribute(
    'href',
    /\/room\/fixture-post\/$/,
  );
  await expect(page).toHaveURL(/\/room\/$/);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(link).toBeFocused();
});

test('the RSS feed lists published posts only', async ({ request }) => {
  const res = await request.get('/rss.xml');
  expect(res.ok()).toBe(true);
  const xml = await res.text();
  expect(xml).toContain('<title>Fixture post for tests</title>');
  for (const title of drafts) expect(xml).not.toContain(title);
});

// With JavaScript on, gev-room.js swaps in the XI picked by GEV (tests/gev.spec.ts),
// so the site.json XI is checked as it's built into the page.
test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the XI pitch and channel card render from site.json', async ({ page }) => {
    await page.goto('/room/');
    await expect(page.locator('.pitch .player')).toHaveCount(11);
    const named = site.bestXI.players.filter((p) => p.name);
    await expect(page.locator('.pitch .player span')).toHaveCount(named.length);
    if (named.length) {
      await expect(page.locator('.xi figcaption')).toContainText(`Formation ${site.bestXI.formation}.`);
      await expect(page.locator('.xi h2')).toHaveText(site.bestXI.title ?? 'My XI');
    } else {
      await expect(page.locator('.xi figcaption')).toHaveText('Picks coming soon.');
    }
    // The dugout and the bench show under the pitch once they're set.
    const staff = page.locator('.xi-staff');
    if (site.bestXI.coach) await expect(staff).toContainText(site.bestXI.coach);
    if (site.bestXI.assistant) await expect(staff).toContainText(site.bestXI.assistant);
    for (const sub of site.bestXI.subs ?? []) await expect(staff).toContainText(sub);
    const masala = page.getByRole('complementary', {
      name: 'Real Madrid Masala channel',
    });
    await expect(masala).toContainText('My unofficial channel of short videos on Real Madrid');
    // The Watch button shows only when site.json has a channel URL.
    if (site.channel.url) {
      const watch = masala.getByRole('link', { name: /Watch the channel/ });
      await expect(watch).toHaveAttribute('href', site.channel.url);
      await expect(watch).toHaveAttribute('target', '_blank');
    } else {
      await expect(masala.getByRole('link')).toHaveCount(0);
    }
  });
});

test('the sports tech lab lists each idea with a demo slot or video', async ({ page }) => {
  await page.goto('/room/');
  const lab = page.getByRole('region', { name: 'Sports tech lab' });
  await expect(lab).toBeVisible();
  const ideas = lab.locator('li.idea');
  expect(await ideas.count()).toBeGreaterThan(0);
  for (const idea of await ideas.all()) {
    await expect(idea.getByRole('heading', { level: 3 })).toHaveCount(1);
    const media = (await idea.locator('video').count()) + (await idea.locator('.idea-slot').count());
    expect(media).toBe(1);
  }
  // Nothing in a card spills past its edge.
  const over = await ideas.evaluateAll((els) => els.filter((el) => el.scrollWidth > el.clientWidth).length);
  expect(over).toBe(0);
});

test('the all-time XI post shows the dream XI from site.json', async ({ page }) => {
  await page.goto('/room/my-all-time-real-madrid-best-xi/');
  const xi = page.locator('.post-article .xi');
  await expect(xi.locator('.pitch .player')).toHaveCount(11);
  await expect(xi.locator('h2')).toHaveText(site.bestXI.title ?? 'My XI');
  if (site.bestXI.coach) await expect(xi.locator('.xi-staff')).toContainText(site.bestXI.coach);
  await expect(page.locator('#pitch')).toHaveCount(0);
});

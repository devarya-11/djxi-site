import { test, expect } from '@playwright/test';

// Section 2 of the brief: professional and personal stay separate.
// Words with a business meaning too (goal, pitch, match, league) are left out.
const SPORT =
  /\b(football|soccer|cricket|goalkeeper|striker|penalty|penalties|wicket|innings|real madrid|ucl|champions league|bernab[eé]u|kick-?off|offside)\b/i;

test('hero, About, Work and Projects are sport-free', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('.hero-in').innerText()).not.toMatch(SPORT);
  for (const id of ['about', 'work', 'projects']) {
    await page.goto(`/${id}/`);
    expect(await page.locator(`#${id}`).innerText(), id).not.toMatch(SPORT);
  }
});

test('the professional card shows the full name only', async ({ page }) => {
  await page.goto('/about/');
  const card = page.getByRole('complementary', { name: 'Professional card' });
  await expect(card).toContainText('Devarya Jhunjhunwala');
  expect(await card.innerText()).not.toMatch(/\bDJ\b|DJXI/);
});

// The homepage entrance is the one addition: it builds the mark before the
// hero, and is gone once it has played.
for (const path of ['/', '/about/', '/work/', '/cv/', '/projects/', '/play/', '/room/', '/contact/']) {
  test(`the DJXI mark only appears in the nav, footer, entrance and games on ${path}`, async ({ page }) => {
    await page.goto(path);
    const stray = await page.evaluate(() => {
      const allowed = ['.nav', '.menu', '.foot', '#games', '.egg', '.entrance'];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const hits: string[] = [];
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement!;
        if (allowed.some((s) => el.closest(s))) continue;
        const text = (el.closest('.mark') ? el.closest('.mark')!.textContent : n.textContent) ?? '';
        if (/DJXI|DJ\s*XI/.test(text.replace(/\s+/g, ''))) hits.push(text.trim());
      }
      return hits;
    });
    expect(stray).toEqual([]);
  });
}

test('no club crests or competition logos', async ({ page }) => {
  await page.goto('/');
  const images = await page
    .locator('img')
    .evaluateAll((imgs) => imgs.map((i) => `${(i as HTMLImageElement).src} ${(i as HTMLImageElement).alt}`));
  for (const i of images) expect(i).not.toMatch(/crest|uefa|champions|real-?madrid|logo/i);
});

test('the Person data lists contact profiles, not the fan channel', async ({ page }) => {
  await page.goto('/');
  const person = JSON.parse(
    (await page.locator('script[type="application/ld+json"]').first().textContent())!,
  );
  expect(person['@type']).toBe('Person');
  expect(JSON.stringify(person.sameAs ?? [])).not.toMatch(/youtube|madrid/i);
});

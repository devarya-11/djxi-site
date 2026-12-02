import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('GEV posts render in the Sports tech lab and open in the reader', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('/room/');
  const box = page.locator('#lab #gev-posts');
  await expect(box.locator('.post')).toHaveCount(3);
  await expect(box.locator('.post.lead')).toContainText('The best players in the world right now');
  await expect(box.locator('.gev-top3 li')).toHaveCount(3);

  const open = box.getByRole('button', { name: "By GEV, the 2026 Ballon d'Or belongs to Michael Olise" });
  await open.click();
  const dialog = page.getByRole('dialog', { name: "By GEV, the 2026 Ballon d'Or belongs to Michael Olise" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { level: 1 })).toHaveText(
    "By GEV, the 2026 Ballon d'Or belongs to Michael Olise",
  );
  await expect(dialog.locator('.gev-t').first()).toBeVisible();
  await expect(dialog.getByRole('link', { name: 'Open as a page' })).toBeHidden();

  // The in-post button swaps to another GEV post without closing the dialog.
  await dialog.getByRole('button', { name: 'How GEV works' }).click();
  const reader = page.getByRole('dialog', { name: 'GEV: every action a player makes, counted in goals' });
  await expect(reader.getByRole('heading', { level: 1 })).toHaveText(
    'GEV: every action a player makes, counted in goals',
  );
  await expect(reader.locator('.gev-flow li')).toHaveCount(5);

  await page.keyboard.press('Escape');
  await expect(reader).toBeHidden();
  await expect(open).toBeFocused();
  expect(errors).toEqual([]);
});

test('the live GEV ranking comes from gev-live.json', async ({ page }) => {
  await page.route('**/gev-live.json', (route) =>
    route.fulfill({
      json: {
        updated: '2026-12-09',
        rows: [{ name: 'Test Player', club: 'Real Madrid', pos: 'Striker', gev: 20, matches: 25, rating: 8 }],
      },
    }),
  );
  await page.goto('/room/');
  const lead = page.locator('#gev-posts .post.lead');
  await expect(lead).toContainText('Test Player leads on 20.0 GEV in 25 matches. Updated 9 Dec 2026.');
});

test('the Room XI is picked by GEV', async ({ page }) => {
  await page.goto('/room/');
  const xi = page.locator('.xi');
  await expect(xi.locator('h2')).toHaveText('My XI, picked by GEV');
  await expect(xi.locator('.pitch .player')).toHaveCount(11);
  await expect(xi.locator('.pitch .gev-xi')).toHaveCount(11);
  await expect(xi.locator('#xiForm')).toHaveText(/^\d(-\d)+$/);
  await expect(xi.locator('#xiCap')).toContainText('Jude Bellingham has the highest GEV in the squad');
  await expect(xi.locator('.xi-staff')).toBeHidden();
  const form = await xi.locator('#xiForm').textContent();
  await expect(xi.locator('.pitch')).toHaveAttribute('aria-label', `Pitch showing a ${form} formation`);
});

test('the Room XI comes from the squad in gev-live.json', async ({ page }) => {
  const live = JSON.parse(readFileSync('public/gev-live.json', 'utf8'));
  live.xi.squad[0] = ['Test Keeper', 99, ['GK'], 'C'];
  await page.route('**/gev-live.json', (route) => route.fulfill({ json: live }));
  await page.goto('/room/');
  await expect(page.locator('.pitch .player', { hasText: 'Keeper' })).toContainText('99.0');
});

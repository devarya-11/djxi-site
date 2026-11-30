import { test, expect } from '@playwright/test';

const pages = [
  ['about', 'About', '/about/'],
  ['work', 'Work', '/work/'],
  ['cv', 'CV', '/cv/'],
  ['projects', 'Projects', '/projects/'],
  ['games', 'Games', '/play/'],
  ['room', 'Real Madrid Room', '/room/'],
  ['contact', 'Contact', '/contact/'],
] as const;

test.describe('nav', () => {
  test('skip link is first in the tab order', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveText('Skip to content');
  });

  test('mobile menu opens and a link goes to its page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const menu = page.locator('#menu');
    await expect(page.locator('.links')).toBeHidden();
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(menu).toBeVisible();
    await menu.getByRole('link', { name: 'Projects' }).click();
    await expect(page).toHaveURL(/\/projects\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Projects/);
    await expect(page.locator('#menu')).toBeHidden();
  });

  test('Escape closes the mobile menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(page.locator('#menu')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('#menu')).toBeHidden();
  });

  test('each tab is its own page, marked as current in the nav', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.locator('.links a[aria-current="page"]')).toHaveCount(0);
    for (const [id, label, href] of pages) {
      await page.locator(`.links a[data-page="${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`${href}$`));
      await expect(page.locator(`main #${id}`)).toBeVisible();
      await expect(page.locator(`.links a[data-page="${id}"]`)).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('.links a[aria-current="page"]')).toHaveCount(1);
      await expect(page.locator('.links a[aria-current="page"]')).toHaveText(label);
    }
  });

  test('each page links on to the next one', async ({ page }) => {
    for (const [i, [, , href]] of pages.entries()) {
      const [, nextLabel, nextHref] = pages[(i + 1) % pages.length]!;
      await page.goto(href);
      const next = page.getByRole('navigation', { name: 'Next page' }).getByRole('link');
      await expect(next).toHaveAttribute('href', nextHref);
      await expect(next).toContainText(nextLabel);
    }
  });

  test('the homepage lists every page', async ({ page }) => {
    await page.goto('/');
    const rows = page.locator('.index .row');
    await expect(rows).toHaveCount(pages.length);
    for (const [i, [, , href]] of pages.entries()) await expect(rows.nth(i)).toHaveAttribute('href', href);
  });
});

// The homepage entrance is the tunnel walk-out: see walkout.spec.ts.

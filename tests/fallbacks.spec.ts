import { test, expect } from '@playwright/test';

test('the menu works without popover support', async ({ page }) => {
  await page.addInitScript(() => {
    for (const key of ['popover', 'showPopover', 'hidePopover', 'togglePopover']) {
      delete (HTMLElement.prototype as unknown as Record<string, unknown>)[key];
    }
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const button = page.getByRole('button', { name: 'Menu' });
  const menu = page.locator('#menu');
  await expect(button).not.toHaveAttribute('popovertarget');
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).toBeHidden();

  await button.click();
  await expect(menu).toBeVisible();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();

  await button.click();
  await menu.getByRole('link', { name: 'Work' }).click();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL(/\/work\/$/);
});

test('the closed menu stays hidden on wide screens', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Menu' })).toBeHidden();
});

test('Full screen puts the game frame in full screen', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/play/');
  await page.getByRole('tab', { name: /UCL Draft/ }).click();
  const panel = page.getByRole('tabpanel', { name: /UCL Draft/ });
  await panel.getByRole('button', { name: 'Play UCL Draft' }).click();
  await expect(panel.getByRole('status')).toHaveText('Playing. Progress saves on this device.', {
    timeout: 30_000,
  });
  const full = panel.getByRole('button', { name: 'Full screen' });
  await expect(full).toBeVisible();
  await full.click();
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement?.matches('[data-frame]') ?? false))
    .toBe(true);
  await page.evaluate(() => document.exitFullscreen());
  await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
});

test('a project with an embed URL opens sandboxed in the sheet', async ({ page }) => {
  await page.goto('/projects/');
  // No project has an embedUrl yet, so add a row's button the way the
  // Projects component renders it.
  await page.evaluate(() => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-sm';
    b.dataset.embed = '/robots.txt';
    b.dataset.title = 'Embed check';
    b.textContent = 'Try it';
    document.querySelector('#plist .p-act')!.append(b);
  });
  const tryIt = page.getByRole('button', { name: 'Try it' });
  await tryIt.click();
  const sheet = page.getByRole('dialog', { name: 'Embed check' });
  await expect(sheet).toBeVisible();
  const frame = sheet.locator('iframe');
  await expect(frame).toHaveAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
  await expect(frame).toHaveAttribute('src', '/robots.txt');
  await expect(sheet.getByRole('link', { name: 'New tab' })).toHaveAttribute('href', '/robots.txt');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(page.locator('#sheetBody iframe')).toHaveCount(0);
  await expect(tryIt).toBeFocused();
});

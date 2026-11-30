import { test, expect } from '@playwright/test';

test('each filter shows the right rows and announces the count', async ({ page }) => {
  await page.goto('/projects/');
  const filters = page.getByRole('group', {
    name: 'Filter projects by organisation',
  });
  const rows = page.locator('#plist .prow');
  const visible = page.locator('#plist .prow:visible');
  const status = page.locator('#plistStatus');
  await expect(status).toHaveAttribute('role', 'status');

  const counts = await rows.evaluateAll((els) =>
    els.reduce<Record<string, number>>((acc, el) => {
      const org = (el as HTMLElement).dataset.org!;
      acc[org] = (acc[org] ?? 0) + 1;
      return acc;
    }, {}),
  );
  const total = await rows.count();
  expect(total).toBeGreaterThan(0);

  for (const [org, n] of Object.entries(counts)) {
    await filters.getByRole('button', { name: org, exact: true }).click();
    await expect(filters.getByRole('button', { name: org, exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(visible).toHaveCount(n);
    await expect(visible.locator('.p-org')).toHaveText(Array(n).fill(org));
    await expect(status).toHaveText(`Showing ${n} ${org} project${n === 1 ? '' : 's'}.`);
  }
  await filters.getByRole('button', { name: 'All', exact: true }).click();
  await expect(visible).toHaveCount(total);
  await expect(status).toHaveText(`Showing all ${total} projects.`);
  await expect(filters.locator('[aria-pressed="true"]')).toHaveCount(1);
});

test('status is shown with a shape and a word, not colour alone', async ({ page }) => {
  await page.goto('/projects/');
  const statuses = page.locator('.p-status');
  for (const s of await statuses.all()) {
    await expect(s).toHaveText(/^(Live|Building|Internal)$/);
    await expect(s.locator('i[aria-hidden="true"]')).toHaveCount(1);
  }
});

test('rows only show Visit or Try it when there is somewhere to go', async ({ page }) => {
  await page.goto('/projects/');
  for (const row of await page.locator('#plist .prow').all()) {
    const actions = row.locator('.p-act a, .p-act button');
    expect(await actions.count()).toBeLessThanOrEqual(1);
    for (const a of await row.locator('.p-act a').all()) {
      await expect(a).toHaveAttribute('href', /^https?:\/\//);
    }
  }
});

for (const path of [
  '/',
  '/about/',
  '/work/',
  '/projects/',
  '/play/',
  '/room/',
  '/contact/',
  '/room/fixture-post/',
  '/missing-page/',
]) {
  test(`no dead links on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('a[href="#"], a[href=""], a[href^="javascript:"]')).toHaveCount(0);
    // Every in-page anchor points at something that exists.
    const targets = await page.locator('a[href*="#"]').evaluateAll((as) =>
      as
        .map((a) => new URL((a as HTMLAnchorElement).href))
        .filter((u) => u.pathname === location.pathname)
        .map((u) => u.hash.slice(1))
        .filter((id) => !document.getElementById(id)),
    );
    expect(targets).toEqual([]);
  });
}

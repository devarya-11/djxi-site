import { test, expect, type Page } from '@playwright/test';

// Section 8: touch targets at least 44×44px, with 8px or more between
// neighbours. Links inside running prose are exempt, as in WCAG 2.5.8.
async function measure(page: Page, scope = 'a[href], button, [role="tab"], canvas[tabindex]') {
  return page.evaluate((selector) => {
    const prose = '.r-body a, .reader-note a, .skip';
    const els = [...document.querySelectorAll<HTMLElement>(selector)].filter((el) => {
      if (el.matches(prose)) return false;
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      return (
        r.width > 0 &&
        r.height > 0 &&
        style.visibility !== 'hidden' &&
        !el.closest('[hidden], dialog:not([open])')
      );
    });
    const name = (el: HTMLElement) =>
      `${el.tagName.toLowerCase()} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 30)}"`;
    // A stretched link counts its card as the target (see .post-open).
    const box = (el: HTMLElement) =>
      el.matches('.post-open') ? el.closest('.post')!.getBoundingClientRect() : el.getBoundingClientRect();
    const small = els
      .map((el) => [el, box(el)] as const)
      .filter(([, r]) => r.width < 44 - 0.5 || r.height < 44 - 0.5)
      .map(([el, r]) => `${name(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
    const close: string[] = [];
    for (let i = 0; i < els.length; i++) {
      for (let j = i + 1; j < els.length; j++) {
        const a = els[i]!;
        const b = els[j]!;
        if (a.contains(b) || b.contains(a)) continue;
        const ra = box(a);
        const rb = box(b);
        const dx = Math.max(0, Math.max(ra.left, rb.left) - Math.min(ra.right, rb.right));
        const dy = Math.max(0, Math.max(ra.top, rb.top) - Math.min(ra.bottom, rb.bottom));
        const gap = Math.hypot(dx, dy);
        if (gap < 8 - 0.5) close.push(`${name(a)} / ${name(b)} ${gap.toFixed(1)}px`);
      }
    }
    return { small, close };
  }, scope);
}

for (const viewport of [
  { width: 390, height: 844 },
  { width: 1280, height: 900 },
]) {
  test(`touch targets are big enough and spaced at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await page.locator('.hero.ready').waitFor();
    // The ball and goal move around; wait until they've appeared.
    await page.waitForTimeout(1500);
    const { small, close } = await measure(page);
    expect(small).toEqual([]);
    expect(close).toEqual([]);

    if (viewport.width < 900) {
      await page.getByRole('button', { name: 'Menu' }).click();
      // The open menu covers the page, so only its own targets are reachable.
      const menu = await measure(page, '#menu a, .menu-btn');
      expect(menu.small).toEqual([]);
      expect(menu.close).toEqual([]);
    }
  });
}

test('a whole Room post card opens the post', async ({ page }) => {
  await page.goto('/room/');
  const card = page.locator('.post', { hasText: 'Fixture post for tests' });
  await card.scrollIntoViewIfNeeded();
  const box = (await card.boundingBox())!;
  // Click near the card's bottom-right corner, away from the title text.
  await page.mouse.click(box.x + box.width - 12, box.y + box.height - 12);
  await expect(page.getByRole('dialog', { name: 'Fixture post for tests' })).toBeVisible();
});

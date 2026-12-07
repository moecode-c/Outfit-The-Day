import { expect, test, type Page } from '@playwright/test';
import { watchErrors } from './helpers';

// Side test: images are the bulk of the site's bandwidth. Cards load a small copy, hover-only photos
// wait for a mouse, and nothing below the fold downloads before it is scrolled to.

/** Widths requested for product photos (Unsplash `w=`, picsum `/<w>/<h>`, uploads `-w<w>.webp`). */
const requestedWidth = (url: string) => Number(/[?&]w=(\d+)/.exec(url)?.[1] ?? /picsum\.photos\/seed\/[^/]+\/(\d+)\//.exec(url)?.[1] ?? /-w(\d+)\.webp/.exec(url)?.[1] ?? NaN);

function trackImages(page: Page) {
  const urls: string[] = [];
  page.on('request', (r) => {
    if (r.resourceType() === 'image') urls.push(r.url());
  });
  return urls;
}

/** HTTP status of each image response, by URL. */
function imageStatuses(page: Page) {
  const status = new Map<string, number>();
  page.on('response', (r) => {
    if (r.request().resourceType() === 'image') status.set(r.url(), r.status());
  });
  return status;
}

test.describe('images', () => {
  test('product cards load a small copy and the second photo only on hover', async ({ page }) => {
    const errors = watchErrors(page);
    const urls = trackImages(page);
    const status = imageStatuses(page);
    await page.goto('/en/search?q=dress');
    await page.waitForLoadState('networkidle');

    // A card with a second photo waiting for hover (HoverImg leaves a hidden marker until then).
    // Pin it by href: the marker disappears on hover, so the :has() locator would move to another card.
    const href = await page.locator('a.group[href*="/p/"]:has(span[hidden])').first().getAttribute('href');
    const card = page.locator(`a.group[href="${href}"]`).first();
    const first = card.locator('img').first();
    // naturalWidth is no use here: test uploads are 1px images, which srcset scaling rounds to 0.
    const src = await first.evaluate((i: HTMLImageElement) => i.currentSrc);
    await expect.poll(() => status.get(src), { timeout: 20_000 }).toBe(200);
    // A ~300px card should never pull the 1600px copy.
    expect(requestedWidth(await first.evaluate((i: HTMLImageElement) => i.currentSrc))).toBeLessThanOrEqual(800);

    await expect(card.locator('img')).toHaveCount(1);
    const before = urls.length;
    await card.hover();
    await expect(card.locator('img')).toHaveCount(2);
    await expect.poll(() => urls.length).toBeGreaterThan(before);
    await expect(card.locator('img').nth(1)).toHaveCSS('opacity', '1');
    expect(errors).toEqual([]);
  });

  test('touch screens never download hover-only photos @mobile', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile project only');
    await page.goto('/en/search?q=dress');
    await page.waitForLoadState('networkidle');
    const card = page.locator('a.group[href*="/p/"]').first();
    await expect(card.locator('img')).toHaveCount(1);
    // Phones pick a copy for their screen width, not the full image.
    expect(requestedWidth(await card.locator('img').first().evaluate((i: HTMLImageElement) => i.currentSrc))).toBeLessThanOrEqual(800);
  });

  test('home page defers images below the fold', async ({ page }) => {
    const urls = trackImages(page);
    await page.goto('/en');
    await page.waitForLoadState('networkidle');
    const initial = urls.length;
    const total = await page.locator('img').count();
    // Hero and the first rows load; the rest (and every hover image) wait.
    expect(initial).toBeLessThan(total);
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
    });
    await page.waitForLoadState('networkidle');
    expect(urls.length).toBeGreaterThan(initial);
  });
});

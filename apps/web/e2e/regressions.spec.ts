import { expect, Page, test } from '@playwright/test';
import { api, buyableProduct, login, uniq, watchErrors } from './helpers';

// Each test guards one bug found in the pre-launch review.

test('unknown addresses show the shop’s own 404 page in the right language', async ({ page }) => {
  for (const [path, title] of [['/en/no/such/page', 'Page not found'], ['/ar/no-such-page', 'الصفحة غير موجودة'], ['/en/p/no-such-product', 'Page not found']]) {
    const res = await page.goto(path);
    expect(res!.status(), path).toBe(404);
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(page.locator('footer')).toBeVisible();
  }
});

test('searching again from the results page closes the search overlay', async ({ page }) => {
  await page.goto('/en/search?q=linen');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  const overlay = page.getByRole('dialog', { name: 'Search' });
  await overlay.getByRole('textbox').fill('dress');
  await overlay.getByRole('textbox').press('Enter');
  await expect(page).toHaveURL(/q=dress/);
  await expect(overlay).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('dress');

  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await expect(overlay).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(overlay).toHaveCount(0);
});

test('switching language keeps the search words', async ({ page }) => {
  await page.goto('/en/search?q=linen&sort=price_asc');
  await page.getByRole('link', { name: 'العربية' }).first().click();
  await expect(page).toHaveURL(/\/ar\/search\?q=linen&sort=price_asc/);
});

test('the announcement bar is visible in Arabic', async ({ page }) => {
  await page.goto('/ar');
  const inView = () => page.locator('.marquee span').evaluateAll((els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > 0 && r.left < innerWidth; }).length);
  expect(await inView()).toBeGreaterThan(0);
  await page.locator('.marquee').evaluate((e) => e.getAnimations().forEach((a) => { a.currentTime = 29_000; }));
  expect(await inView()).toBeGreaterThan(0);
});

test('account, seller and admin pages fit the screen @mobile', async ({ page }) => {
  for (const [who, paths] of [
    ['customer', ['/account/orders', '/account/addresses']],
    ['kemet', ['/seller', '/seller/products', '/seller/orders']],
    ['admin', ['/admin', '/admin/outbox', '/admin/finance']],
  ] as const) {
    await page.goto('about:blank'); // nothing of the last page is still loading and setting cookies
    await page.context().clearCookies();
    await login(page, who);
    for (const path of paths) {
      await page.goto('/en' + path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), path).toBeLessThanOrEqual(1);
    }
  }
});

test.describe('session', () => {
  const expireAccess = (page: Page) => page.context().clearCookies({ name: 'otd_at' });

  test('coming back after the access token expired keeps you signed in', async ({ page }) => {
    await login(page, 'customer');
    await page.goto('/en/account/orders');
    await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible();
    await expireAccess(page);
    await page.goto('/en/account/profile');
    await expect(page.getByRole('heading', { name: 'Profile' })).toBeVisible();
    await expect(page).not.toHaveURL(/login/);
  });

  test('several tabs renewing at once do not sign you out', async ({ page, context }) => {
    await login(page, 'customer');
    await page.goto('/en/account/orders');
    await expect(page.getByRole('heading', { name: 'Orders' })).toBeVisible();
    const tabs = [page, await context.newPage(), await context.newPage(), await context.newPage()];
    await expireAccess(page);
    await Promise.all(tabs.map((t) => t.goto('/en/account/orders')));
    for (const t of tabs) {
      await expect(t.getByRole('heading', { name: 'Orders' })).toBeVisible();
      await expect(t).not.toHaveURL(/login/);
    }
  });
});

test.describe('bag', () => {
  /** The bag saved with the account; a browser that opens the shop picks it up. */
  const setBag = (page: Page, items: unknown[]) => api(page.request, 'PUT', '/account/cart', { items });

  test('checkout orders what is left when stock ran low', async ({ page, browser, request }) => {
    const { p, v } = await buyableProduct(request);
    const seller = await browser.newPage();
    await login(seller, 'kemet');
    const setStock = (stock: number) => api(seller.request, 'PATCH', `/seller/products/${p._id}/stock`, { variants: [{ id: v._id, stock }] });
    await login(page, 'customer');
    await setBag(page, [{ product: p._id, variant: v._id, qty: 5 }]);
    await setStock(2);
    try {
      await page.goto('/en/checkout');
      await expect(page.getByText('Only 2 left — quantity adjusted at checkout')).toBeVisible();
      await page.getByRole('button', { name: 'Place order' }).click();
      await expect(page).toHaveURL(/placed=1/);
      const number = decodeURIComponent(page.url().split('/account/orders/')[1].split('?')[0]);
      const order = await api(page.request, 'GET', '/orders/' + number);
      expect(order.subOrders[0].items[0].qty).toBe(2);
    } finally {
      await setStock(v.stock);
      await seller.close();
    }
  });

  test('a product that no longer exists leaves the bag by itself', async ({ page, request }) => {
    const { p, v } = await buyableProduct(request);
    await login(page, 'customer');
    await setBag(page, [{ product: p._id, variant: v._id, qty: 1 }, { product: 'f'.repeat(24), variant: 'e'.repeat(24), qty: 1 }]);
    await page.goto('/en/bag');
    await expect(page.getByRole('button', { name: 'Bag (1)' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Checkout' })).toBeEnabled();
    await page.getByRole('button', { name: 'Remove' }).click();
    await expect(page.getByText('Your bag is empty.')).toBeVisible();
  });

  test('coupon errors are in the shopper’s language', async ({ page, request }) => {
    const { p, v } = await buyableProduct(request);
    await login(page, 'customer');
    await setBag(page, [{ product: p._id, variant: v._id, qty: 1 }]);
    await page.goto('/ar/bag');
    await page.getByPlaceholder('كود الخصم').fill('NOPE');
    await page.getByPlaceholder('كود الخصم').press('Enter');
    await expect(page.getByText('كود الخصم غير صحيح.')).toBeVisible();
    await page.getByRole('button', { name: 'إزالة' }).first().click(); // the product; the second one removes the coupon
    await expect(page.getByText('حقيبتك فارغة.')).toBeVisible();
  });

  test('adding from two open tabs keeps both products', async ({ page, context, request }) => {
    const { items } = await api(request, 'GET', '/products?inStock=true&facets=false&limit=2');
    const tabs = [page, await context.newPage()];
    for (const [i, tab] of tabs.entries()) await tab.goto('/en/p/' + items[i].slug);
    for (const [i, tab] of tabs.entries()) {
      const p = await api(request, 'GET', '/products/' + items[i].slug);
      const color = p.colors.find((c: any) => p.variants.some((v: any) => v.color === c._id && v.stock > 0));
      const inColor = p.variants.filter((v: any) => v.color === color._id);
      await tab.getByRole('button', { name: color.name.en, exact: true }).first().click();
      if (inColor.length > 1) await tab.getByRole('button', { name: inColor.find((v: any) => v.stock > 0).size, exact: true }).first().click();
      await tab.getByRole('button', { name: 'Add to bag' }).click();
    }
    for (const tab of tabs) await expect(tab.getByRole('button', { name: 'Bag (2)', includeHidden: true })).toBeAttached();
    await page.reload();
    await expect(page.getByRole('button', { name: 'Bag (2)' })).toBeVisible();
  });
});

test('product text cannot break out of the structured data', async ({ page, request }) => {
  const { p } = await buyableProduct(request);
  const errors = watchErrors(page);
  await login(page, 'kemet');
  const evil = `x</script><script>window.__pwned=1</script>${uniq()}`;
  const made = await api(page.request, 'POST', '/seller/products', {
    category: p.category._id ?? p.category, department: 'MEN', title: { en: evil, ar: '' }, description: { en: evil, ar: '' }, price: 10000, submit: false,
    colors: [{ key: 'c1', name: { en: 'White', ar: 'أبيض' }, hex: '#ffffff', family: 'white', images: [p.colors[0].images[0]] }],
    variants: [{ colorKey: 'c1', size: 'M', stock: 1 }],
  });
  await page.goto('/en/p/' + made.slug);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('x</script>');
  expect(await page.evaluate(() => (window as any).__pwned)).toBeUndefined();
  expect(JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent())!).name).toBe(evil);
  expect(errors).toEqual([]);
  await api(page.request, 'DELETE', '/seller/products/' + made._id);
});

test('opening a product form for a while does not undo sales made meanwhile', async ({ page, browser, request }) => {
  const { p, v } = await buyableProduct(request);
  await login(page, 'kemet');
  const stock = async () => (await api(page.request, 'GET', `/seller/products/${p._id}`)).variants.find((x: any) => x._id === v._id).stock;
  const before = await stock();
  await page.goto(`/en/seller/products/${p._id}`);
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeVisible();

  const shopper = await browser.newPage();
  await login(shopper, 'customer');
  const [address] = await api(shopper.request, 'GET', '/account/addresses');
  const order = await api(shopper.request, 'POST', '/orders', { items: [{ product: p._id, variant: v._id, qty: 1 }], addressId: address._id, paymentMethod: 'COD' });

  const saved = page.waitForResponse((r) => r.request().method() === 'PUT' && r.url().includes('/seller/products/'));
  await page.getByRole('button', { name: 'Save changes' }).click();
  expect((await saved).status()).toBe(200);
  expect(await stock()).toBe(before - 1);

  const full = await api(shopper.request, 'GET', '/orders/' + order.number);
  await api(shopper.request, 'POST', `/orders/sub/${full.subOrders[0]._id}/cancel`, { reason: 'test' });
  expect(await stock()).toBe(before);
  await shopper.close();
});

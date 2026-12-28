import { expect, Page, test } from '@playwright/test';
import { api, buyableProduct, csrf, login, uniq, watchErrors } from './helpers';

// Each test guards one bug found in the second pre-launch review (December 2026).

const PNG = { name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000970485973000003e8000003e801b57b526b0000000d494441540899636060606000000005000187a14ed40000000049454e44ae426082', 'hex') };

/** A new shopper (signed in on `page`) with one delivered order. */
async function deliveredOrder(page: Page) {
  const n = uniq();
  await api(page.request, 'POST', '/auth/register', { name: 'Hunt Shopper', email: `hunt${n}@otd.test`, phone: `0101${n}`, password: 'Shopper123!' });
  const gov = (await api(page.request, 'GET', '/geo/governorates'))[0]._id;
  const a = await api(page.request, 'POST', '/account/addresses', { fullName: 'Hunt Shopper', phone: '01001234567', governorate: gov, city: 'Cairo', street: '1 St' });
  const { p, v } = await buyableProduct(page.request);
  const { number } = await api(page.request, 'POST', '/orders', { items: [{ product: p._id, variant: v._id, qty: 1 }], addressId: a._id, paymentMethod: 'COD' });
  const order = await api(page.request, 'GET', `/orders/${number}`);
  const seller = await page.context().browser()!.newContext({ baseURL: process.env.WEB_URL ?? 'http://localhost:3100' });
  const sp = await seller.newPage();
  await login(sp, 'kemet');
  for (const b of [{ status: 'CONFIRMED' }, { status: 'SHIPPED', courier: 'Bosta' }, { status: 'DELIVERED' }]) await api(sp.request, 'POST', `/seller/orders/${order.subOrders[0]._id}/status`, b);
  await seller.close();
  return number as string;
}

async function kemetProduct(page: Page) {
  const own = await api(page.request, 'GET', '/seller/products?status=LIVE&limit=100');
  return own.items[0];
}

test('clicking the "photos" caption of a return does not remove a photo', async ({ page }) => {
  const number = await deliveredOrder(page);
  await page.goto(`/en/account/orders/${number}`);
  await page.getByRole('button', { name: 'Return items' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type=file]').setInputFiles(PNG);
  await expect(dialog.getByText('✓ 1')).toBeVisible();
  await dialog.getByText('Photos', { exact: false }).first().click();
  await page.waitForTimeout(300);
  await expect(dialog.getByText('✓ 1')).toBeVisible();
});

test('a reason typed for one product is not offered for the next', async ({ page }) => {
  await login(page, 'admin');
  await page.route('**/api/admin/products?*', async (r) => {
    const res = await r.fetch({ url: r.request().url().replace('status=PENDING', 'status=LIVE') });
    const data = await res.json();
    for (const p of data.items) p.status = 'PENDING';
    await r.fulfill({ response: res, json: data });
  });
  await page.goto('/en/admin/products');
  const reject = page.getByRole('main').getByRole('button', { name: 'Reject', exact: true });
  await reject.first().click();
  await page.getByRole('dialog').getByRole('textbox').fill('Photos are blurry');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await reject.nth(1).click();
  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveValue('');
});

test('saving a discount keeps unsaved changes, and a live product has no "Save draft"', async ({ page }) => {
  await login(page, 'kemet');
  const p = await kemetProduct(page);
  await page.goto(`/en/seller/products/${p._id}`);
  const title = page.getByLabel('Title · EN *');
  await title.fill('My unsaved title');
  await page.locator('select:has(option[value="FIXED_PRICE"])').selectOption('PERCENT');
  await page.getByLabel('%').fill('5');
  await Promise.all([page.waitForResponse((r) => r.url().endsWith(p._id) && r.request().method() === 'GET'), page.getByRole('button', { name: 'Save', exact: true }).click()]);
  await page.waitForTimeout(500);
  await expect(title).toHaveValue('My unsaved title');
  await expect(page.getByRole('button', { name: 'Save draft' })).toHaveCount(0);
  await api(page.request, 'PUT', `/seller/products/${p._id}/discount`, { type: null });
});

test('a coupon that stopped working can be taken off the bag', async ({ page }) => {
  const { p, v } = await buyableProduct(page.request);
  await page.addInitScript(([product, variant]) => {
    if (sessionStorage.getItem('hunt')) return;
    sessionStorage.setItem('hunt', '1');
    localStorage.setItem('otd-bag', JSON.stringify([{ product, variant, qty: 1 }]));
    sessionStorage.setItem('otd-coupon', 'EXPIRED1');
  }, [p._id, v._id]);
  await page.goto('/en/bag');
  await expect(page.getByText('Invalid coupon code')).toBeVisible();
  await page.getByText('EXPIRED1').locator('..').getByRole('button').click();
  await expect(page.getByText('Invalid coupon code')).toHaveCount(0);
  expect(await page.evaluate(() => sessionStorage.getItem('otd-coupon'))).toBeNull();
});

test('a damaged saved bag does not break the shop', async ({ page }) => {
  const errors = watchErrors(page);
  await page.addInitScript(() => localStorage.setItem('otd-bag', 'null'));
  await page.goto('/en');
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('price filter: Arabic digits work and "clear" empties the boxes', async ({ page }) => {
  await page.goto('/en/women');
  const min = page.getByRole('complementary').getByPlaceholder('Min');
  await min.fill('٥٠٠');
  await expect(min).toHaveValue('500');
  await min.press('Enter');
  await expect(page).toHaveURL(/minPrice=500/);
  await page.getByRole('complementary').getByRole('button', { name: 'Clear' }).click();
  await expect(page).not.toHaveURL(/minPrice/);
  await expect(min).toHaveValue('');
});

test('a heart that could not be saved goes back, and guests return to the product after signing in', async ({ page }) => {
  const { p } = await buyableProduct(page.request);
  await page.goto(`/en/p/${p.slug}`);
  const add = page.getByRole('button', { name: /add to wishlist/i }).first();
  await add.click();
  await expect(page).toHaveURL(new RegExp(`/login\\?next=.*${p.slug}`));
  await login(page, 'customer');
  await api(page.request, 'DELETE', `/account/wishlist/${p._id}`);
  await page.goto(`/en/p/${p.slug}`);
  await page.waitForLoadState('networkidle');
  await page.route('**/api/account/wishlist/**', (r) => (r.request().method() === 'POST' ? r.fulfill({ status: 500, json: { message: 'Internal server error' } }) : r.continue()));
  await add.click();
  await expect(page.getByText('Something went wrong on our side')).toBeVisible();
  await expect(add).toBeVisible();
});

test('product data for search engines has full image addresses', async ({ page }) => {
  await login(page, 'kemet');
  const { p } = await buyableProduct(page.request);
  const up = await page.request.post('/api/files?visibility=public', { multipart: { file: PNG }, headers: await csrf(page.request) });
  const { url } = await up.json();
  // A draft of its own (its brand can preview it), so no demo product changes.
  const made = await api(page.request, 'POST', '/seller/products', {
    category: p.category._id ?? p.category, department: 'MEN', title: { en: `Hunt ${uniq()}`, ar: '' }, description: { en: 'x', ar: '' }, price: 10000, submit: false,
    colors: [{ key: 'c1', name: { en: 'White', ar: 'أبيض' }, hex: '#ffffff', family: 'white', images: [url] }],
    variants: [{ colorKey: 'c1', size: 'M', stock: 1 }],
  });
  await page.goto('/en/p/' + made.slug);
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').first().textContent())!);
  expect(ld.image.length).toBeGreaterThan(0);
  for (const i of ld.image) expect(i).toMatch(/^https?:\/\//);
  await api(page.request, 'DELETE', '/seller/products/' + made._id);
});

test('an invoice that cannot be loaded says so instead of loading forever', async ({ page }) => {
  await login(page, 'kemet');
  await page.goto('/en/seller/finance/invoices/000000000000000000000000');
  await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
});

test('signing out from a panel leads to the shop, not to the sign-in page', async ({ page }) => {
  await login(page, 'customer');
  await page.goto('/en/account/orders');
  await page.getByRole('main').getByRole('button', { name: 'Sign out' }).click();
  await page.waitForTimeout(1500);
  await expect(page).toHaveURL(/\/en\/?$/);
  // Later, without reloading the page, a private page asks to sign in again.
  await page.waitForTimeout(500);
  await page.evaluate(() => (window as any).next.router.push('/en/account/orders'));
  await expect(page).toHaveURL(/\/login\?next=/);
});

test('admins with one permission can use the pages they are given', async ({ page, browser }) => {
  await login(page, 'admin');
  const pages = { coupons: '/admin/coupons', settings: '/admin/settings', catalog: '/admin/categories', content: '/admin/content', orders: '/admin/orders', finance: '/admin/finance', products: '/admin/products', sellers: '/admin/sellers', users: '/admin/users', reports: '/admin/reports' };
  for (const [perm, path] of Object.entries(pages)) {
    const email = `lim${perm}${uniq()}@otd.test`;
    await api(page.request, 'POST', '/admin/admins', { name: 'Limited', email, password: 'Limited123!', perms: [perm] });
    const ctx = await browser.newContext({ baseURL: process.env.WEB_URL ?? 'http://localhost:3100' });
    const p = await ctx.newPage();
    const refused: string[] = [];
    p.on('response', (r) => r.status() === 403 && refused.push(r.url()));
    await api(p.request, 'POST', '/auth/login', { identifier: email, password: 'Limited123!' });
    for (const x of ['/admin', path]) {
      await p.goto('/en' + x);
      await expect(p.getByRole('heading', { level: 1 })).toBeVisible();
      await p.waitForLoadState('networkidle');
    }
    if (perm === 'coupons') {
      await p.getByRole('button', { name: 'New coupon' }).click();
      await p.getByRole('dialog').getByText('Selected brands', { exact: false }).click();
      await expect(p.getByRole('dialog').getByText('Kemet Studio')).toBeVisible();
    }
    expect(refused, perm).toEqual([]);
    await ctx.close();
  }
});

test('a form cannot be saved while a photo is uploading, and typing meanwhile is kept', async ({ page }) => {
  await login(page, 'kemet');
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route('**/api/files*', async (r) => {
    await held;
    await r.continue();
  });
  await page.goto('/en/seller/products/new');
  await page.locator('input[type=file]').first().setInputFiles(PNG);
  await expect(page.getByText('Uploading…')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit for review' })).toBeDisabled();
  await page.getByLabel('Colour name (EN)').fill('Olive');
  release();
  await expect(page.getByRole('button', { name: 'Submit for review' })).toBeEnabled();
  await expect(page.getByText('Uploading…')).toHaveCount(0);
  await expect(page.locator('img[src*="/uploads/"]')).toHaveCount(1);
  await expect(page.getByLabel('Colour name (EN)')).toHaveValue('Olive');
});

test('what was bought or removed on another device does not come back to the bag', async ({ page }) => {
  const { p, v } = await buyableProduct(page.request);
  await login(page, 'customer');
  await api(page.request, 'PUT', '/account/cart', { items: [] });
  const cart = async () => (await (await page.request.get('/api/account/cart')).json()).length;
  const here = () => page.evaluate(() => JSON.parse(localStorage.getItem('otd-bag') ?? '[]').length);

  // Filled as a guest: joins the saved bag.
  await page.goto('/en');
  await page.evaluate(([product, variant]) => {
    localStorage.setItem('otd-bag', JSON.stringify([{ product, variant, qty: 1 }]));
    localStorage.removeItem('otd-bag-saved');
  }, [p._id, v._id]);
  await page.reload();
  await expect.poll(cart).toBe(1);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('otd-bag-saved'))).toBeTruthy();

  // Bought with the phone: gone here as well.
  await api(page.request, 'PUT', '/account/cart', { items: [] });
  await page.reload();
  await expect.poll(here).toBe(0);
  await page.waitForTimeout(1000);
  expect(await cart()).toBe(0);
});

test('sizes in the filters are in wearing order', async ({ page }) => {
  await page.goto('/en/women');
  const sizes = await page.getByRole('complementary').getByRole('button', { name: /^(XS|S|M|L|XL)$/ }).allTextContents();
  expect(sizes.length).toBeGreaterThan(2);
  expect(sizes).toEqual(['XS', 'S', 'M', 'L', 'XL'].filter((x) => sizes.includes(x)));
});

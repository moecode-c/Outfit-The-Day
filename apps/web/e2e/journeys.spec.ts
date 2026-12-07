import { expect, Page, test } from '@playwright/test';
import { api, buyableProduct, login, uniq, watchErrors } from './helpers';

// Longer journeys through the real forms, as each person does them.

const photo = async (page: Page, name = 'photo.png') => ({ name, mimeType: 'image/png', buffer: await page.screenshot({ clip: { x: 0, y: 0, width: 300, height: 400 } }) });
const visit = async (page: Page, path: string, title: string | RegExp) => {
  await page.goto('/en' + path);
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
};

test('a new customer registers, adds an address, pays by InstaPay and returns the item', async ({ page, browser, request }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  const { p, v } = await buyableProduct(request);
  const n = uniq();

  // Sent to sign in from checkout; registering brings them back there with the bag intact.
  await page.goto('/en/p/' + p.slug);
  const size = page.getByRole('button', { name: v.size, exact: true });
  if (await size.count()) await size.first().click();
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Checkout' }).click();
  await expect(page).toHaveURL(/\/login\?next=/);
  await page.getByRole('link', { name: 'Create account' }).click();
  await page.getByLabel('Full name').fill('Mona Test');
  await page.getByLabel('Email').fill(`mona${n}@otd.test`);
  await page.getByLabel('Mobile number').fill('0101' + n);
  await page.getByLabel('Password').fill('Customer123!');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/en\/checkout/);

  // No saved address yet: the form is open.
  await page.getByLabel('Mobile number').fill('12345');
  await page.getByLabel('Recipient name').fill('Mona Test');
  await page.getByLabel('Governorate').selectOption({ label: 'Cairo' });
  await page.getByLabel('City').fill('Maadi');
  await page.getByLabel('Street').fill('9 Road 9');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Invalid Egyptian mobile number')).toBeVisible();
  await page.getByLabel('Mobile number').fill('0101' + n);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('radio', { name: /Mona Test/ })).toBeChecked();

  await page.locator('label').filter({ hasText: 'InstaPay' }).first().click();
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page).toHaveURL(/placed=1/);
  const number = decodeURIComponent(page.url().split('/account/orders/')[1].split('?')[0]);

  // Payment proof.
  await page.locator('input[type=file]').first().setInputFiles(await photo(page, 'proof.png'));
  await expect(page.getByRole('link', { name: 'proof.png' })).toBeVisible();
  await page.getByLabel('Transfer reference number').fill('IP' + n);
  await page.getByRole('button', { name: 'Submit proof' }).click();
  await expect(page.getByText(/proof/i).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit proof' })).toHaveCount(0);

  // The brand confirms the payment and delivers.
  const seller = await (await browser.newContext()).newPage();
  const sellerErrors = watchErrors(seller);
  await login(seller, 'kemet');
  await visit(seller, '/seller/orders', 'Orders');
  await seller.getByRole('link', { name: new RegExp(number) }).first().click();
  await seller.getByRole('button', { name: 'Confirm payment received' }).click();
  for (const name of ['Confirm order', 'Mark processing']) {
    const b = seller.getByRole('button', { name });
    if (name === 'Confirm order' && !(await b.waitFor({ timeout: 3000 }).then(() => true, () => false))) continue;
    await b.click();
  }
  await seller.getByRole('button', { name: 'Mark shipped' }).click();
  await seller.getByRole('dialog').getByLabel('Courier name').fill('Bosta');
  await seller.getByRole('dialog').getByRole('button', { name: 'Mark shipped' }).click();
  await seller.getByRole('button', { name: 'Mark delivered' }).click();
  await expect(seller.getByRole('button', { name: 'Mark delivered' })).toHaveCount(0);

  // The customer returns it with a photo, and reviews it.
  await page.goto('/en/account/orders/' + number);
  await page.getByRole('button', { name: 'Return items' }).click();
  const ret = page.getByRole('dialog');
  await ret.getByRole('combobox').first().selectOption('1');
  await ret.locator('input[type=file]').setInputFiles(await photo(page));
  await expect(ret.getByText('✓ 1')).toBeVisible();
  await ret.getByRole('button', { name: /request|submit/i }).click();
  await expect(ret).toHaveCount(0);
  await expect(page.getByText(/^R-/).first()).toBeVisible();

  await visit(seller, '/seller/returns', 'Returns');
  const card = seller.locator('div.border').filter({ hasText: number }).first();
  await card.getByRole('button', { name: 'Approve' }).click();
  await card.getByRole('button', { name: 'Mark received' }).click();
  await seller.getByRole('dialog').getByRole('button', { name: 'Mark received' }).click();
  await card.getByRole('button', { name: 'Mark refunded' }).click();
  await seller.getByRole('dialog').locator('input[type=file]').setInputFiles(await photo(seller, 'refund.png'));
  await expect(seller.getByRole('dialog').getByRole('link', { name: 'refund.png' })).toBeVisible();
  await seller.getByRole('dialog').getByRole('button', { name: 'Mark refunded' }).click();
  await expect(card.getByText('Refunded').first()).toBeVisible();

  await page.reload();
  await expect(page.getByText('Refunded').first()).toBeVisible();
  expect(errors).toEqual([]);
  expect(sellerErrors).toEqual([]);
  await seller.context().close();
});

test('a brand creates a size guide, a product with photos and a look', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const n = uniq();
  page.on('dialog', (d) => d.accept());
  await login(page, 'kemet');

  await visit(page, '/seller/size-guides', 'Size guides');
  await page.getByRole('button', { name: 'New size guide' }).click();
  await page.getByRole('dialog').getByRole('textbox').first().fill('Guide ' + n);
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(new RegExp('Guide ' + n, 'i'))).toBeVisible();

  await visit(page, '/seller/products/new', 'New product');
  await page.getByLabel('Title · EN').fill('Journey Tee ' + n);
  await page.getByLabel('Category').selectOption({ index: 2 });
  await page.getByLabel('Price (EGP)').fill('499.50');
  await page.locator('input[type=file]').first().setInputFiles([await photo(page, 'a.png'), await photo(page, 'b.png')]);
  await expect(page.getByRole('button', { name: 'Remove' }).first()).toBeAttached();
  await page.getByTitle('Stock').first().fill('3');
  await page.getByRole('button', { name: 'Submit for review' }).click();
  await expect(page).toHaveURL(/\/seller\/products\/[a-f0-9]{24}/);
  await expect(page.getByRole('heading', { level: 1, name: 'Journey Tee ' + n })).toBeVisible();
  const made = await api(page.request, 'GET', '/seller/products/' + page.url().split('/').pop());
  expect(made).toMatchObject({ status: 'PENDING', price: 49950, totalStock: 3 });
  expect(made.colors[0].images).toHaveLength(2);

  await visit(page, '/seller/looks', 'Looks');
  await page.getByRole('button', { name: 'New look' }).click();
  const look = page.getByRole('dialog');
  await look.getByLabel(/· EN/).first().fill('Journey look ' + n);
  await look.locator('input[type=file]').setInputFiles(await photo(page));
  const picks = look.locator('button.border-2');
  await picks.nth(0).click();
  await picks.nth(1).click();
  await look.getByRole('button', { name: 'Save' }).click();
  await expect(look).toHaveCount(0);
  await expect(page.getByText('Journey look ' + n)).toBeVisible();

  // Leave the shop as it was.
  const looks = await api<any[]>(page.request, 'GET', '/seller/looks');
  await api(page.request, 'DELETE', '/seller/looks/' + looks.find((l) => l.title.en === 'Journey look ' + n)._id);
  await api(page.request, 'DELETE', '/seller/products/' + made._id);
  expect(errors).toEqual([]);
});

test('an admin manages coupons, categories and settings, and reads reports and emails', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const n = uniq();
  page.on('dialog', (d) => d.accept());
  await login(page, 'admin');
  const dialog = page.getByRole('dialog');
  const save = async () => {
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toHaveCount(0);
  };

  await visit(page, '/admin/coupons', 'Coupons');
  await page.getByRole('button', { name: 'New coupon' }).click();
  await dialog.getByLabel('Code').fill('J' + n);
  await dialog.getByLabel('Value').fill('10');
  await dialog.getByLabel('To', { exact: true }).fill('2031-05-20');
  await save();
  const row = page.getByRole('row').filter({ hasText: 'J' + n });
  await expect(row).toContainText('20 May 2031');
  // The end date must not move by a day each time the coupon is saved.
  await row.getByRole('button', { name: 'Edit' }).click();
  await expect(dialog.getByLabel('To', { exact: true })).toHaveValue('2031-05-20');
  await save();
  await expect(row).toContainText('20 May 2031');
  await row.getByRole('button', { name: 'Delete' }).click();
  await expect(row).toHaveCount(0);

  await visit(page, '/admin/categories', 'Categories');
  await page.getByRole('button', { name: 'New category' }).click();
  await dialog.getByLabel(/· EN/).fill('Journey ' + n);
  await dialog.locator('input[type=file]').setInputFiles(await photo(page));
  await expect(dialog.getByRole('button', { name: 'Remove' })).toBeAttached();
  await save();
  const cat = page.getByRole('row').filter({ hasText: 'Journey ' + n });
  await cat.getByRole('button', { name: 'Edit' }).click();
  await dialog.getByRole('button', { name: 'Remove' }).focus();
  await page.keyboard.press('Enter');
  await save();
  const cats = await api<any[]>(page.request, 'GET', '/admin/categories');
  expect(cats.find((c) => c.name.en === 'Journey ' + n).image || '').toBe('');
  await cat.getByRole('button', { name: 'Delete' }).click();
  await expect(cat).toHaveCount(0);

  await visit(page, '/admin/settings', 'Settings');
  const before = await api(page.request, 'GET', '/admin/settings');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText(/saved/i).first()).toBeVisible();
  const strip = ({ updatedAt, __v, ...s }: any) => s;
  expect(strip(await api(page.request, 'GET', '/admin/settings'))).toEqual(strip(before));

  await visit(page, '/admin/reports', 'Reports');
  await expect(page.getByRole('table')).toBeVisible();
  for (const tab of ['Commission', 'Coupon usage', 'Returns']) {
    await page.locator('section').getByRole('button', { name: tab, exact: true }).click();
    await expect(page.getByRole('table')).toBeVisible();
  }

  await visit(page, '/admin/outbox', 'Email outbox');
  const mail = page.locator('main li button').first();
  if (await mail.count()) {
    await mail.click();
    await expect(page.frameLocator('iframe[title=email]').locator('body')).toContainText(/\S/);
  }
  // The email preview runs no scripts, so it also refuses the one Playwright adds to every frame.
  expect(errors.filter((e) => !/Blocked script execution in 'about:srcdoc'/.test(e))).toEqual([]);
});

test('opening and saving a form without changes keeps everything as it was', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  const dialog = page.getByRole('dialog');
  const strip = (x: any): any => JSON.parse(JSON.stringify(x, (k, v) => (k === 'updatedAt' || k === '__v' || v === null ? undefined : v)));
  const unchanged = async (path: string, act: () => Promise<void>) => {
    const before = strip(await api(page.request, 'GET', path));
    await act();
    expect(strip(await api(page.request, 'GET', path)), path).toEqual(before);
  };
  const editFirst = async () => {
    await page.getByRole('button', { name: 'Edit', exact: true }).first().click();
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toHaveCount(0);
  };

  await login(page, 'admin');
  await visit(page, '/admin/shipping', /Shipping/);
  await unchanged('/admin/governorates', editFirst);
  await visit(page, '/admin/categories', 'Categories');
  await unchanged('/admin/categories', editFirst);
  await visit(page, '/admin/coupons', 'Coupons');
  await unchanged('/admin/coupons', editFirst);
  await visit(page, '/admin/content', 'Content');
  await unchanged('/admin/banners', editFirst);
  await page.getByRole('button', { name: 'Pages', exact: true }).click();
  await unchanged('/admin/pages', editFirst);

  // A new page can't take the address of an existing one.
  await unchanged('/admin/pages', async () => {
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await dialog.getByRole('textbox').first().fill('terms');
    await dialog.getByLabel(/· EN/).first().fill('Oops');
    await dialog.getByLabel(/· EN/).last().fill('Oops');
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog.getByText(/already/i)).toBeVisible();
  });

  await page.goto('about:blank');
  await login(page, 'kemet');
  await visit(page, '/seller/store', /Store/);
  await unchanged('/sellers/me', async () => {
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Done').first()).toBeVisible();
  });
  await visit(page, '/seller/size-guides', 'Size guides');
  await unchanged('/seller/size-guides', editFirst);
  await visit(page, '/seller/looks', 'Looks');
  await unchanged('/seller/looks', editFirst);
  expect(errors).toEqual([]);
});

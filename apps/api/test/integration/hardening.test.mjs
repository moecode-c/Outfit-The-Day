// Concurrency, money-safety, input-handling and moderation rules that only show up off the happy path.
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import mongoose from 'mongoose';
import { as, client, freshCustomer, uniq } from './client.mjs';

const g = client();
let admin, nour, kemet, gov, category, image;

before(async () => {
  [admin, nour, kemet] = [await as('admin'), await as('nour'), await as('kemet')];
  gov = (await g.get('/geo/governorates')).data[0]._id;
  category = (await g.get('/categories')).data.find((c) => c.slug === 'tops')._id;
  image = (await nour.upload('public')).data.url;
});

const productBody = (over = {}) => ({
  category,
  department: 'WOMEN',
  title: { en: `Hardening ${uniq()}`, ar: 'اختبار' },
  description: { en: 'Test', ar: '' },
  price: 100_00,
  colors: [{ key: 'c1', name: { en: 'Black', ar: 'أسود' }, hex: '#000000', family: 'black', images: [image] }],
  variants: [{ colorKey: 'c1', size: 'M', stock: 10 }],
  ...over,
});

/** A live product of `seller` with the given stock. */
async function liveProduct(seller = nour, over = {}) {
  const p = await seller.ok('POST', '/seller/products', productBody(over));
  if (p.status !== 'LIVE') await admin.ok('POST', `/admin/products/${p._id}/approve`, {});
  return seller.ok('GET', `/seller/products/${p._id}`);
}
/** The same product as the seller's edit form would send it back. */
const editBody = (p, over = {}) => ({
  category: p.category,
  department: p.department,
  title: p.title,
  description: p.description,
  price: p.price,
  colors: p.colors.map((c) => ({ key: c._id, name: c.name, hex: c.hex, family: c.family, images: c.images })),
  variants: p.variants.map((v) => ({ key: v._id, colorKey: v.color, size: v.size, sku: v.sku, stock: v.stock })),
  ...over,
});

async function shopper() {
  const c = await freshCustomer();
  const a = await c.ok('POST', '/account/addresses', { label: 'Home', fullName: 'Test Shopper', phone: '01001234567', governorate: gov, city: 'Nasr City', street: '12 Abbas El Akkad', building: '4' });
  return Object.assign(c, { addressId: a._id });
}
const order = async (c, items, extra = {}) => {
  const r = await c.ok('POST', '/orders', { items, addressId: c.addressId, paymentMethod: 'COD', ...extra });
  return c.ok('GET', `/orders/${r.number}`);
};
const line = (p, qty = 1) => ({ product: p._id, variant: p.variants[0]._id, qty });
const stockOf = async (p, seller = nour) => (await seller.ok('GET', `/seller/products/${p._id}`)).variants[0].stock;
async function deliver(seller, sub) {
  for (const b of [{ status: 'CONFIRMED' }, { status: 'SHIPPED', courier: 'Bosta' }, { status: 'DELIVERED' }]) await seller.ok('POST', `/seller/orders/${sub._id}/status`, b);
}
const statuses = (rs) => rs.map((r) => r.status);
const ledgerFor = async (seller, sub) => (await seller.ok('GET', '/seller/finance')).entries.filter((e) => e.subOrder?.number === sub.number);

describe('double submits and races', () => {
  it('cancelling twice at once returns the stock once', async () => {
    const p = await liveProduct();
    const c = await shopper();
    const sub = (await order(c, [line(p, 2)])).subOrders[0];
    assert.equal(await stockOf(p), 8);
    const rs = await Promise.all(Array.from({ length: 5 }, () => c.post(`/orders/sub/${sub._id}/cancel`, { reason: 'Changed my mind' })));
    assert.equal(rs.filter((r) => r.status < 300).length, 1, statuses(rs).join());
    assert.ok(rs.every((r) => r.status < 500), statuses(rs).join());
    assert.equal(await stockOf(p), 10);
  });

  it('marking delivered twice at once charges the commission once', async () => {
    const p = await liveProduct();
    const c = await shopper();
    const sub = (await order(c, [line(p)])).subOrders[0];
    await nour.ok('POST', `/seller/orders/${sub._id}/status`, { status: 'CONFIRMED' });
    await nour.ok('POST', `/seller/orders/${sub._id}/status`, { status: 'SHIPPED', courier: 'Bosta' });
    const rs = await Promise.all(Array.from({ length: 5 }, () => nour.post(`/seller/orders/${sub._id}/status`, { status: 'DELIVERED' })));
    assert.equal(rs.filter((r) => r.status < 300).length, 1, statuses(rs).join());
    assert.equal((await ledgerFor(nour, sub)).filter((e) => e.type === 'COMMISSION').length, 1);
  });

  it('a burst of orders never oversells and never fails after taking the order', async () => {
    const p = await liveProduct(nour, { variants: [{ colorKey: 'c1', size: 'M', stock: 3 }] });
    const cs = await Promise.all(Array.from({ length: 6 }, shopper));
    const rs = await Promise.all(cs.map((c) => c.post('/orders', { items: [line(p)], addressId: c.addressId, paymentMethod: 'COD' })));
    assert.equal(rs.filter((r) => r.status < 300).length, 3, statuses(rs).join());
    assert.ok(rs.every((r) => r.status < 300 || r.status === 409), statuses(rs).join());
    const after = await nour.ok('GET', `/seller/products/${p._id}`);
    assert.equal(after.variants[0].stock, 0);
    assert.equal(after.totalStock, 0);
    assert.deepEqual(after.sizes, []);
  });

  it('a double-clicked "Place order" creates one order', async () => {
    const p = await liveProduct();
    const c = await shopper();
    const body = { items: [line(p)], addressId: c.addressId, paymentMethod: 'COD' };
    const rs = await Promise.all([c.post('/orders', body), c.post('/orders', body)]);
    assert.equal(rs.filter((r) => r.status < 300).length, 1, statuses(rs).join());
    assert.equal((await c.ok('GET', '/orders')).length, 1);
  });

  it('saving an old product form does not undo the sales made meanwhile', async () => {
    const p = await liveProduct();
    const c = await shopper();
    await order(c, [line(p, 4)]); // 10 → 6 while the form shows 10
    const variants = (stock) => [{ key: p.variants[0]._id, colorKey: p.colors[0]._id, size: 'M', sku: p.variants[0].sku, stock, prevStock: 10 }];
    await nour.ok('PUT', `/seller/products/${p._id}`, editBody(p, { variants: variants(10) }));
    assert.equal(await stockOf(p), 6, 'untouched field keeps the real stock');
    await nour.ok('PUT', `/seller/products/${p._id}`, editBody(p, { variants: variants(15) }));
    assert.equal(await stockOf(p), 11, 'adding 5 adds 5 to the real stock');
    await nour.ok('PATCH', `/seller/products/${p._id}/stock`, { variants: [{ id: p.variants[0]._id, stock: 8, prevStock: 10 }] });
    assert.equal(await stockOf(p), 9, 'quick stock edit applies the difference too');
  });
});

describe('coupons and returns', () => {
  it('the last use of a limited coupon is still recorded on each item', async () => {
    const p = await liveProduct();
    const code = `LAST${uniq()}`;
    await admin.ok('POST', '/admin/coupons', { code, type: 'PERCENT', value: 10, usageLimit: 1, scope: 'GLOBAL' });
    const c = await shopper();
    const sub = (await order(c, [line(p, 2)], { couponCode: code })).subOrders[0];
    assert.equal(sub.couponShare, 20_00);
    assert.equal(sub.items.reduce((s, i) => s + i.couponShare, 0), 20_00);
    const other = await shopper();
    assert.equal((await other.post('/orders', { items: [line(p)], addressId: other.addressId, paymentMethod: 'COD', couponCode: code })).status, 400);
  });

  it('repeating an item in a return request cannot return more than was bought', async () => {
    const p = await liveProduct();
    const c = await shopper();
    const sub = (await order(c, [line(p)])).subOrders[0];
    await deliver(nour, sub);
    const item = sub.items[0]._id;
    const twice = await c.post('/returns', { subOrder: sub._id, items: [{ item, qty: 1 }, { item, qty: 1 }], reason: 'SIZE' });
    assert.equal(twice.status, 400);
  });

  it('a return is opened once, refunded once and reversed once', async () => {
    const p = await liveProduct();
    const c = await shopper();
    const sub = (await order(c, [line(p)])).subOrders[0];
    await deliver(nour, sub);
    const body = { subOrder: sub._id, items: [{ item: sub.items[0]._id, qty: 1 }], reason: 'SIZE' };
    const open = await Promise.all(Array.from({ length: 4 }, () => c.post('/returns', body)));
    assert.equal(open.filter((r) => r.status < 300).length, 1, statuses(open).join());
    const ret = open.find((r) => r.status < 300).data;
    for (const a of ['approve', 'received']) await nour.ok('POST', `/seller/returns/${ret._id}/${a}`, {});
    const refund = await Promise.all(Array.from({ length: 4 }, () => nour.post(`/seller/returns/${ret._id}/refunded`, {})));
    assert.equal(refund.filter((r) => r.status < 300).length, 1, statuses(refund).join());
    assert.equal((await ledgerFor(nour, sub)).filter((e) => e.type === 'RETURN_REVERSAL').length, 1);
    assert.equal(await stockOf(p), 10);
  });
});

describe('transfer proofs', () => {
  it('a rejected proof can be sent again with the same transfer reference, but not on another order', async () => {
    const p = await liveProduct();
    const c = await shopper();
    const sub = (await order(c, [line(p)], { paymentMethod: 'INSTAPAY' })).subOrders[0];
    const referenceNo = `IP${uniq()}`;
    const send = async (s, ref = referenceNo) => c.post(`/orders/sub/${s._id}/proof`, { file: (await c.upload('private')).data.url, referenceNo: ref });
    assert.ok((await send(sub)).status < 300);
    await nour.ok('POST', `/seller/orders/${sub._id}/payment/reject`, { reason: 'Screenshot is not readable' });
    const again = await send(sub);
    assert.ok(again.status < 300, JSON.stringify(again.data));
    const second = (await order(c, [line(p)], { paymentMethod: 'INSTAPAY' })).subOrders[0];
    assert.equal((await send(second)).status, 400);
  });

  it('a rejected commission payment can be sent again with the same reference', async () => {
    const referenceNo = `SP${uniq()}`;
    const pay = async (seller = nour) => seller.post('/seller/finance/payments', { amount: 100, file: (await seller.upload('private')).data.url, referenceNo });
    const first = await pay();
    assert.ok(first.status < 300, JSON.stringify(first.data));
    assert.equal((await pay()).status, 400, 'still waiting for review');
    await admin.ok('POST', `/admin/finance/payments/${first.data._id}/reject`, { reason: 'Not received' });
    assert.equal((await pay(kemet)).status, 400, 'another brand cannot use it');
    const second = await pay();
    assert.ok(second.status < 300, JSON.stringify(second.data));
    const both = await Promise.all([1, 2, 3].map(() => admin.post(`/admin/finance/payments/${second.data._id}/confirm`, {})));
    assert.equal(both.filter((r) => r.status < 300).length, 1, statuses(both).join());
    const paid = (await nour.ok('GET', '/seller/finance')).entries.filter((e) => e.type === 'PAYMENT' && e.note.includes(referenceNo));
    assert.equal(paid.length, 1, 'credited once');
  });

  it('only links to our own uploads are accepted as files', async () => {
    const p = await liveProduct();
    const c = await shopper();
    const sub = (await order(c, [line(p)], { paymentMethod: 'INSTAPAY' })).subOrders[0];
    const { url, key } = (await c.upload('private')).data;
    for (const file of [`https://evil.example/${key}`, `javascript:alert(1)//${key}`, `${url}?x=/${key}`]) {
      assert.equal((await c.post(`/orders/sub/${sub._id}/proof`, { file, referenceNo: `IP${uniq()}` })).status, 400, file);
    }
  });

  it('product and store photos must be uploads or https links', async () => {
    for (const bad of ['javascript:alert(1)', 'http://insecure.example/a.jpg', 'data:text/html,hi']) {
      const r = await nour.post('/seller/products', productBody({ colors: [{ key: 'c1', name: { en: 'Black', ar: '' }, hex: '#000000', family: 'black', images: [bad] }] }));
      assert.equal(r.status, 400, bad);
    }
    assert.equal((await nour.patch('/sellers/me', { logo: 'javascript:alert(1)' })).status, 400);
  });
});

describe('moderation', () => {
  it('changing a hidden product and showing it again goes through review', async () => {
    const p = await liveProduct();
    await nour.ok('PATCH', `/seller/products/${p._id}/visibility`, { hidden: true });
    await nour.ok('PUT', `/seller/products/${p._id}`, editBody(p, { title: { en: 'Something never reviewed', ar: '' } }));
    const shown = await nour.ok('PATCH', `/seller/products/${p._id}/visibility`, { hidden: false });
    assert.equal(shown.status, 'PENDING');
    assert.equal((await g.get(`/products/${p.slug}`)).status, 404);
  });

  it('hiding and showing an unchanged product needs no review', async () => {
    const p = await liveProduct();
    await nour.ok('PATCH', `/seller/products/${p._id}/visibility`, { hidden: true });
    assert.equal((await nour.ok('PATCH', `/seller/products/${p._id}/visibility`, { hidden: false })).status, 'LIVE');
  });

  it('a product hidden by an admin stays hidden whatever the seller saves', async () => {
    const p = await liveProduct();
    await admin.ok('POST', `/admin/products/${p._id}/hide`, {});
    await nour.ok('PUT', `/seller/products/${p._id}`, editBody(p, { submit: false }));
    await nour.ok('PUT', `/seller/products/${p._id}`, editBody(p, { submit: true }));
    assert.equal((await nour.ok('GET', `/seller/products/${p._id}`)).status, 'HIDDEN');
    assert.equal((await nour.patch(`/seller/products/${p._id}/visibility`, { hidden: false })).status, 400);
  });

  it('a deleted product is gone for good', async () => {
    const p = await liveProduct();
    await nour.ok('DELETE', `/seller/products/${p._id}`);
    assert.ok((await nour.patch(`/seller/products/${p._id}/visibility`, { hidden: false })).status >= 400);
    assert.equal((await nour.get(`/seller/products/${p._id}`)).status, 404);
    assert.ok((await admin.post(`/admin/products/${p._id}/unhide`, {})).status >= 400);
    const listed = (await nour.ok('GET', '/seller/products?limit=100')).items.some((x) => x._id === p._id);
    assert.equal(listed, false);
  });

  it('unpublished products cannot be read through the by-ids lookup', async () => {
    const p = await nour.ok('POST', '/seller/products', productBody({ submit: false }));
    assert.deepEqual(await g.ok('GET', `/products/by-ids?ids=${p._id}`), []);
  });

  it("a seller cannot detach another brand's size guide", async () => {
    const guide = await nour.ok('POST', '/seller/size-guides', { name: 'Mine', columns: ['Size', 'Bust'], rows: [['M', '90']] });
    const p = await nour.ok('POST', '/seller/products', productBody({ sizeGuide: guide._id }));
    await kemet.del(`/seller/size-guides/${guide._id}`);
    assert.equal((await nour.ok('GET', `/seller/products/${p._id}`)).sizeGuide, guide._id);
  });

  it('category parents cannot form a loop', async () => {
    const mk = (parent) => admin.ok('POST', '/admin/categories', { name: { en: `Loop ${uniq()}`, ar: '' }, departments: ['WOMEN'], parent });
    const a = await mk(null);
    const b = await mk(a._id);
    const r = await admin.put(`/admin/categories/${a._id}`, { name: a.name, departments: ['WOMEN'], parent: b._id });
    assert.equal(r.status, 400);
    for (const c of [b, a]) await admin.ok('DELETE', `/admin/categories/${c._id}`);
  });

  it('looks of a suspended brand leave the shop, and come back', async () => {
    const seller = (await admin.ok('GET', '/admin/sellers')).find((s) => s.slug === 'kemet-studio');
    const has = async () => (await g.ok('GET', '/looks')).some((l) => l.seller.slug === 'kemet-studio');
    if (!(await has())) {
      const ps = (await g.ok('GET', '/products?seller=kemet-studio&limit=2')).items.map((x) => x._id);
      await kemet.ok('POST', '/seller/looks', { title: { en: 'Kemet look', ar: '' }, cover: (await kemet.upload('public')).data.url, products: ps });
    }
    assert.equal(await has(), true);
    const look = (await g.ok('GET', '/looks')).find((l) => l.seller.slug === 'kemet-studio');
    await admin.ok('POST', `/admin/sellers/${seller._id}/suspend`, { reason: 'Test' });
    try {
      assert.equal(await has(), false);
      assert.equal((await g.get(`/looks/${look._id}`)).status, 404);
      assert.ok(!(await g.ok('GET', '/content/home')).looks.some((l) => l._id === look._id));
      assert.ok(!(await g.ok('GET', '/content/sitemap')).looks.some((l) => l._id === look._id));
    } finally {
      await admin.ok('POST', `/admin/sellers/${seller._id}/reactivate`, {});
    }
    assert.equal(await has(), true);
  });

  it('renaming a store makes its products searchable by the new name', async () => {
    const me = await kemet.ok('GET', '/sellers/me');
    const name = `Zarafa${uniq()}`;
    try {
      await kemet.ok('PATCH', '/sellers/me', { storeName: { en: name, ar: me.storeName.ar } });
      assert.ok((await g.ok('GET', `/products?q=${name}`)).total > 0);
    } finally {
      await kemet.ok('PATCH', '/sellers/me', { storeName: me.storeName });
    }
  });
});

describe('bad input is a 4xx, never a 500', () => {
  for (const path of ['/products?minPrice=abc', '/products?rating=x', '/products?q=a&q=b', '/products?size=M&size=L', '/products?page=-1&limit=abc', '/products?color=&size=', '/products?q=%5B%28']) {
    it(`GET ${path}`, async () => assert.equal((await g.get(path)).status, 200));
  }
  it('unknown category shows nothing rather than everything', async () => assert.equal((await g.ok('GET', '/products?category=no-such-category')).total, 0));

  it('malformed ids', async () => {
    const c = await freshCustomer();
    for (const r of [await g.get('/looks/not-an-id'), await c.post('/orders/sub/nope/cancel', { reason: 'xx' }), await c.post('/account/wishlist/nope'), await nour.get('/seller/orders/nope'), await admin.get('/admin/orders/nope'), await admin.get('/admin/users/nope')]) {
      assert.ok(r.status === 400 || r.status === 404, `${r.status} ${JSON.stringify(r.data)}`);
    }
  });

  it('missing reason, bad report dates, duplicate slug', async () => {
    const p = await liveProduct();
    const c = await shopper();
    const sub = (await order(c, [line(p)], { paymentMethod: 'INSTAPAY' })).subOrders[0];
    await c.ok('POST', `/orders/sub/${sub._id}/proof`, { file: (await c.upload('private')).data.url, referenceNo: `IP${uniq()}` });
    assert.equal((await nour.post(`/seller/orders/${sub._id}/payment/reject`, {})).status, 400);
    assert.equal((await admin.get('/admin/reports/sales?from=banana')).status, 400);
    const slug = `dup-${uniq()}`;
    const body = { name: { en: 'Dup', ar: '' }, departments: ['WOMEN'], slug };
    const first = await admin.ok('POST', '/admin/categories', body);
    assert.equal((await admin.post('/admin/categories', body)).status, 409);
    await admin.ok('DELETE', `/admin/categories/${first._id}`);
  });

  it('two people registering the same phone at once', async () => {
    const phone = `011${uniq().slice(-8).padStart(8, '0')}`;
    const rs = await Promise.all([1, 2, 3].map((i) => client().post('/auth/register', { name: 'Race', email: `race${i}-${uniq()}@otd.test`, phone, password: 'Password123!' })));
    assert.equal(rs.filter((r) => r.status < 300).length, 1, statuses(rs).join());
    assert.ok(rs.every((r) => r.status < 300 || r.status === 409), statuses(rs).join());
  });
});

describe('reports and commission', () => {
  it('cells that look like formulas are neutralised in CSV', async () => {
    const me = await kemet.ok('GET', '/sellers/me');
    const p = await liveProduct(kemet, { colors: [{ key: 'c1', name: { en: 'Black', ar: '' }, hex: '#000000', family: 'black', images: [(await kemet.upload('public')).data.url] }] });
    const c = await shopper();
    await order(c, [line(p)]);
    try {
      await kemet.ok('PATCH', '/sellers/me', { storeName: { en: '=HYPERLINK("http://evil")', ar: me.storeName.ar } });
      const text = (await admin.get('/admin/reports/sales?by=seller&format=csv')).data;
      assert.ok(!text.includes('"=HYPERLINK'), text.slice(0, 400));
      assert.ok(text.includes('HYPERLINK'));
    } finally {
      await kemet.ok('PATCH', '/sellers/me', { storeName: me.storeName });
    }
  });

  it('saving a commission without a value is refused instead of clearing the override', async () => {
    const seller = (await admin.ok('GET', '/admin/sellers')).find((s) => s.slug === 'kemet-studio');
    await admin.ok('POST', `/admin/sellers/${seller._id}/commission`, { commissionRate: 7 });
    assert.equal((await admin.post(`/admin/sellers/${seller._id}/commission`, {})).status, 400);
    assert.equal((await admin.ok('GET', `/admin/sellers/${seller._id}`)).commissionRate, 7);
    await admin.ok('POST', `/admin/sellers/${seller._id}/commission`, { commissionRate: null });
    assert.equal((await admin.ok('GET', `/admin/sellers/${seller._id}`)).commissionRate, undefined);
  });
});

describe('content pages', () => {
  it('adding a page never replaces the one already at that address', async () => {
    const before = (await admin.ok('GET', '/admin/pages')).find((p) => p.slug === 'terms');
    const title = { en: 'Other', ar: 'أخرى' };
    assert.equal((await admin.post('/admin/pages', { slug: 'terms', title, body: title })).status, 409);
    assert.deepEqual((await admin.ok('GET', '/admin/pages')).find((p) => p.slug === 'terms'), before);
    await admin.ok('POST', '/admin/pages', { slug: 'hardening-page', title, body: title });
    await admin.ok('DELETE', '/admin/pages/hardening-page');
  });
});

describe('bug hunt (December 2026)', () => {
  it('a malformed brand id on the admin statement is a 404 and the API keeps running', async () => {
    assert.equal((await admin.get('/admin/finance/sellers/not-an-id')).status, 404);
    assert.equal((await g.get('/health')).status, 200);
  });

  it('a seller cannot confirm the payment of an order the customer cancelled', async () => {
    const p = await liveProduct();
    const c = await shopper();
    const sub = (await order(c, [line(p)], { paymentMethod: 'INSTAPAY' })).subOrders[0];
    const proof = (await c.upload('private')).data.url;
    await c.ok('POST', `/orders/sub/${sub._id}/proof`, { file: proof, referenceNo: `HUNT${uniq()}` });
    await c.ok('POST', `/orders/sub/${sub._id}/cancel`, { reason: 'Changed my mind' });
    assert.equal((await nour.post(`/seller/orders/${sub._id}/payment/confirm`)).status, 400);
    assert.equal((await nour.ok('GET', `/seller/orders/${sub._id}`)).status, 'CANCELLED');
    assert.equal(await stockOf(p), 10);
  });

  it('a return can be disputed once, after the brand answered it', async () => {
    const p = await liveProduct();
    const c = await shopper();
    const sub = (await order(c, [line(p)])).subOrders[0];
    await deliver(nour, sub);
    const r = await c.ok('POST', '/returns', { subOrder: sub._id, items: [{ item: sub.items[0]._id, qty: 1 }], reason: 'SIZE' });
    assert.equal((await c.post(`/returns/${r._id}/dispute`, { reason: 'Too early' })).status, 400);
    await nour.ok('POST', `/seller/returns/${r._id}/reject`, { reason: 'Worn' });
    await c.ok('POST', `/returns/${r._id}/dispute`, { reason: 'It was not worn' });
    assert.equal((await c.post(`/returns/${r._id}/dispute`, { reason: 'Again' })).status, 400);
  });

  it("a brand page never lists another brand's products", async () => {
    const [mine, theirs] = [(await nour.ok('GET', '/sellers/me')).slug, (await kemet.ok('GET', '/sellers/me')).slug];
    const page = await g.ok('GET', `/brands/${mine}?seller=${theirs}`);
    assert.ok(page.products.items.every((x) => x.seller.slug === mine));
  });

  it('admins approve products sent for review only, and unhide hidden ones only', async () => {
    const draft = await nour.ok('POST', '/seller/products', productBody({ submit: false }));
    assert.equal((await admin.post(`/admin/products/${draft._id}/approve`, {})).status, 400);
    const live = await liveProduct();
    assert.equal((await admin.post(`/admin/products/${live._id}/approve`, {})).status, 400);
    assert.equal((await admin.post(`/admin/products/${live._id}/unhide`, {})).status, 400);
  });

  it('impossible report dates and fractional coupon amounts are refused', async () => {
    assert.equal((await admin.get('/admin/reports/sales?from=2026-02-30&to=2026-03-01')).status, 400);
    assert.equal((await admin.post('/admin/coupons', { code: `FR${uniq()}`, type: 'FIXED', value: 10.5, scope: 'GLOBAL' })).status, 400);
  });

  it('editing a missing record is a 404, not an empty success', async () => {
    const none = '000000000000000000000000';
    assert.equal((await admin.put(`/admin/coupons/${none}`, { code: 'NONE1', type: 'PERCENT', value: 5, scope: 'GLOBAL' })).status, 404);
    assert.equal((await admin.put(`/admin/banners/${none}`, { placement: 'HERO', title: { en: 'x', ar: '' } })).status, 404);
    assert.equal((await admin.put(`/admin/governorates/${none}`, { name: { en: 'x', ar: '' }, shippingFee: 1, etaDays: 1 })).status, 404);
    assert.equal((await admin.patch(`/admin/looks/${none}`, { featured: true })).status, 404);
  });

  it('addresses keep a deliverable governorate and a default; wishlists hold real products', async () => {
    const c = await shopper();
    const body = { fullName: 'Test Shopper', phone: '01001234567', city: 'Cairo', street: '1 St' };
    assert.equal((await c.put(`/account/addresses/${c.addressId}`, { ...body, governorate: '000000000000000000000000' })).status, 400);
    await c.ok('PUT', `/account/addresses/${c.addressId}`, { ...body, governorate: gov, isDefault: false });
    assert.ok((await c.ok('GET', '/account/addresses')).some((a) => a.isDefault));
    assert.equal((await c.post('/account/wishlist/000000000000000000000000')).status, 404);
  });

  it('a brand owner is not turned into an admin', async () => {
    const r = await admin.post('/admin/admins', { name: 'Nour', email: 'atelier@otd.test', password: 'Whatever123', perms: ['orders'] });
    assert.equal(r.status, 400);
    assert.equal((await nour.get('/seller/orders')).status, 200);
  });
});

describe('second bug hunt (December 2026)', () => {
  let db;
  before(async () => {
    db = await mongoose.createConnection(process.env.MONGODB_URI ?? 'mongodb://localhost:27017/otd_test').asPromise();
  });
  after(() => db?.close());
  const oid = (s) => new mongoose.Types.ObjectId(s);

  /** A new approved brand, signed in as its owner. */
  async function brand(storeName = { en: `Brand ${uniq()}`, ar: '' }) {
    const c = await freshCustomer();
    const nationalIdFile = (await c.upload('private')).data.url;
    const s = await c.ok('POST', '/sellers/apply', { storeName, ownerName: 'Test Owner', phone: '01001234567', email: c.email, businessAddress: '1 Test Street, Cairo', nationalIdFile, instapayHandle: 'test@instapay' });
    await admin.ok('POST', `/admin/sellers/${s._id}/approve`, {});
    await c.login({ identifier: c.email, password: 'Shopper123!' });
    return Object.assign(c, { sellerId: s._id });
  }
  /** Owes 100 EGP on an invoice that was due a month ago. */
  async function overdue(sellerId) {
    const at = new Date(Date.now() - 30 * 86_400_000);
    const inv = await db.collection('invoices').insertOne({ seller: oid(sellerId), number: `INV-T${uniq()}`, periodStart: at, periodEnd: at, openingBalance: 0, periodTotal: 100_00, amountDue: 100_00, paid: 0, dueAt: at, status: 'DUE', remindersSent: [], createdAt: at, updatedAt: at, __v: 0 });
    await db.collection('ledgers').insertOne({ seller: oid(sellerId), type: 'COMMISSION', amount: 100_00, invoice: inv.insertedId, createdAt: at, updatedAt: at });
  }
  const statusOf = async (id) => (await admin.ok('GET', `/admin/sellers/${id}`)).status;

  it('paying an overdue invoice does not reopen a store an admin suspended for another reason', async () => {
    const b = await brand();
    await overdue(b.sellerId);
    await admin.ok('POST', '/admin/finance/enforce');
    assert.equal(await statusOf(b.sellerId), 'SUSPENDED');
    await admin.ok('POST', `/admin/sellers/${b.sellerId}/suspend`, { reason: 'Counterfeit goods' });
    await admin.ok('POST', '/admin/finance/cash', { seller: b.sellerId, amount: 100_00, receiptNo: 'R1' });
    assert.equal(await statusOf(b.sellerId), 'SUSPENDED');
  });

  it('a store suspended again for the same invoice is told again', async () => {
    const b = await brand();
    await overdue(b.sellerId);
    for (let i = 0; i < 2; i++) {
      await admin.ok('POST', '/admin/finance/enforce');
      assert.equal(await statusOf(b.sellerId), 'SUSPENDED');
      const told = (await b.ok('GET', '/notifications')).items.filter((n) => /suspended for unpaid/.test(n.title.en));
      assert.equal(told.length, i + 1);
      await admin.ok('POST', `/admin/sellers/${b.sellerId}/reactivate`, {});
    }
    await admin.ok('POST', '/admin/finance/cash', { seller: b.sellerId, amount: 100_00, receiptNo: 'R2' });
  });

  it('hiding and unhiding a product that was never approved does not publish it', async () => {
    const p = await nour.ok('POST', '/seller/products', productBody());
    assert.equal(p.status, 'PENDING');
    await admin.ok('POST', `/admin/products/${p._id}/hide`, {});
    assert.equal((await admin.ok('POST', `/admin/products/${p._id}/unhide`, {})).status, 'PENDING');
    const live = await liveProduct();
    await admin.ok('POST', `/admin/products/${live._id}/hide`, {});
    assert.equal((await admin.ok('POST', `/admin/products/${live._id}/unhide`, {})).status, 'LIVE');
  });

  it('legal pages can be as long as real terms are', async () => {
    const body = { en: 'Terms and conditions. '.repeat(1500), ar: 'الشروط والأحكام. '.repeat(3000) };
    const r = await admin.post('/admin/pages', { slug: 'long-page', title: { en: 'Long', ar: 'طويل' }, body });
    assert.equal(r.status, 201);
    assert.equal((await g.ok('GET', '/pages/long-page')).body.ar, body.ar);
    await admin.ok('DELETE', '/admin/pages/long-page');
  });

  it('brands and products named in Arabic only are named everywhere', async () => {
    const name = `متجر ${uniq()}`;
    const b = await brand({ en: '', ar: name });
    const p = await liveProduct(b, { title: { en: '', ar: 'قميص' } });
    assert.ok((await b.ok('GET', '/notifications')).items.some((n) => n.title.en.includes('قميص')));
    await order(await shopper(), [line(p)]);
    const report = await admin.ok('GET', '/admin/reports/sales?by=seller');
    assert.ok(report.rows.some((r) => r[0] === name));
  });

  it('customers are not shown what the brand pays OTD, nor internal notes', async () => {
    const c = await shopper();
    const placed = await order(c, [line(await liveProduct())]);
    const sub = placed.subOrders[0];
    await admin.ok('POST', `/admin/orders/${sub._id}/note`, { note: 'Internal: watch this customer' });
    await deliver(nour, sub);
    const seen = JSON.stringify(await c.ok('GET', `/orders/${placed.number}`));
    assert.doesNotMatch(seen, /commission|watch this customer/);
    const other = (await order(c, [line(await liveProduct())])).subOrders[0];
    assert.doesNotMatch(JSON.stringify(await c.ok('POST', `/orders/sub/${other._id}/cancel`, { reason: 'Changed my mind' })), /commission/);
  });

  it('names cannot be blank or only spaces', async () => {
    const blank = { en: ' ', ar: '' };
    assert.equal((await nour.patch('/sellers/me', { storeName: blank })).status, 400);
    assert.equal((await admin.post('/admin/categories', { departments: ['WOMEN'], name: blank })).status, 400);
    assert.equal((await admin.post('/admin/governorates', { name: blank, shippingFee: 1, etaDays: 1 })).status, 400);
    assert.equal((await nour.post('/seller/products', productBody({ title: blank }))).status, 400);
    assert.equal((await client().post('/auth/register', { name: '   ', email: `sp${uniq()}@otd.test`, phone: '01099999999', password: 'Shopper123!' })).status, 400);
  });

  it('an account is a brand or an admin, never both', async () => {
    const c = await freshCustomer();
    const nationalIdFile = (await c.upload('private')).data.url;
    const application = { storeName: { en: `Both ${uniq()}`, ar: '' }, ownerName: 'Both Ways', phone: '01001234567', email: c.email, businessAddress: '1 Test Street, Cairo', nationalIdFile, instapayHandle: 'both@instapay' };
    await c.ok('POST', '/sellers/apply', application);
    assert.equal((await admin.post('/admin/admins', { name: 'Both', email: c.email, password: 'Whatever123', perms: ['orders'] })).status, 400);
    const file = (await admin.upload('private')).data.url;
    assert.equal((await admin.post('/sellers/apply', { ...application, nationalIdFile: file })).status, 400);
  });

  it('a decimal price filter keeps the product at exactly that price', async () => {
    const p = await liveProduct(nour, { price: 19_99 });
    const found = await g.ok('GET', `/products?maxPrice=19.99&minPrice=19.99&limit=48`);
    assert.ok(found.items.some((x) => x._id === p._id));
  });

  it('a renamed category is searchable by its new name', async () => {
    const c = await admin.ok('POST', '/admin/categories', { departments: ['WOMEN'], name: { en: `Old${uniq()}`, ar: '' } });
    const p = await liveProduct(nour, { category: c._id });
    const name = `Renamed${uniq()}`;
    await admin.ok('PUT', `/admin/categories/${c._id}`, { departments: ['WOMEN'], name: { en: name, ar: '' } });
    assert.deepEqual((await g.ok('GET', `/products?q=${name}`)).items.map((x) => x._id), [p._id]);
  });

  it('a second verification email is not sent within a minute', async () => {
    const c = await freshCustomer();
    const sent = async () => db.collection('mails').countDocuments({ to: c.email });
    const before = await sent();
    await c.ok('POST', '/auth/resend-verify');
    assert.equal(await sent(), before);
    await db.collection('users').updateOne({ email: c.email }, { $set: { verifySentAt: new Date(Date.now() - 61_000) } });
    await c.ok('POST', '/auth/resend-verify');
    assert.equal(await sent(), before + 1);
  });

  it('commission invoices are dated in the reader’s language, and ask for money only when some is due', async () => {
    const [owes, credit] = [await brand(), await brand()];
    await db.collection('users').updateOne({ email: owes.email }, { $set: { locale: 'ar' } });
    await admin.ok('POST', '/admin/finance/adjust', { seller: owes.sellerId, amount: 50_00, note: 'Test charge' });
    await admin.ok('POST', '/admin/finance/adjust', { seller: credit.sellerId, amount: -50_00, note: 'Test credit' });
    await admin.ok('POST', '/admin/finance/run-billing');
    const mail = async (c) => (await db.collection('mails').findOne({ to: c.email, subject: /INV-/ })).html;
    assert.doesNotMatch(await mail(owes), /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun) [A-Z][a-z]{2} /);
    assert.doesNotMatch(await mail(credit), /Pay by InstaPay/);
  });

  it('blocking an account that does not exist is a 404', async () => {
    assert.equal((await admin.post('/admin/users/000000000000000000000000/block', { blocked: true })).status, 404);
  });
});

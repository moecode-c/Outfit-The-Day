// Cart pricing, checkout guards and order ownership (the full money flow lives in scripts/e2e.mjs).
import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { as, client, freshCustomer } from './client.mjs';

const g = client();
let A, B, gov;

before(async () => {
  const pick = async (seller) => {
    const list = (await g.get(`/products?seller=${seller}&facets=false&limit=48`)).data.items;
    const p = (await g.get('/products/' + list.find((x) => x.totalStock > 3).slug)).data;
    return { p, v: p.variants.find((v) => v.stock >= 2) };
  };
  A = await pick('atelier-nour');
  B = await pick('kemet-studio');
  gov = (await g.get('/geo/governorates')).data[0]._id;
});

async function shopperWithAddress() {
  const c = await freshCustomer();
  const r = await c.post('/account/addresses', {
    label: 'Home', fullName: 'Test Shopper', phone: '01001234567', governorate: gov, city: 'Nasr City', street: '12 Abbas El Akkad', building: '4', floor: '2', apartment: '8',
  });
  assert.ok(r.status < 300, 'address: ' + JSON.stringify(r.data));
  const list = (await c.get('/account/addresses')).data;
  return Object.assign(c, { addressId: list[0]._id });
}

describe('cart pricing', () => {
  it('groups by brand and the totals add up', async () => {
    const r = await g.post('/cart/price', {
      items: [{ product: A.p._id, variant: A.v._id, qty: 2 }, { product: B.p._id, variant: B.v._id, qty: 1 }],
      governorate: gov,
    });
    assert.ok(r.status < 300, 'status ' + r.status);
    const t = r.data.totals;
    assert.equal(r.data.groups.length, 2);
    assert.equal(t.total, t.items - t.coupon + t.shipping);
    const groupItems = r.data.groups.reduce((s, x) => s + x.items.reduce((a, i) => a + i.lineTotal, 0), 0);
    assert.equal(groupItems, t.items, 'line totals sum to items total');
  });

  it('reports unknown coupons without failing the request', async () => {
    const r = await g.post('/cart/price', { items: [{ product: A.p._id, variant: A.v._id, qty: 1 }], couponCode: 'NOT-A-CODE' });
    assert.ok(r.status < 300, 'status ' + r.status);
    assert.ok(r.data.couponError);
    assert.equal(r.data.totals.coupon, 0);
  });

  it('applies the welcome coupon for a brand-new customer', async () => {
    const c = await freshCustomer();
    const r = await c.post('/cart/price', { items: [{ product: A.p._id, variant: A.v._id, qty: 1 }], couponCode: 'WELCOME10' });
    assert.ok(r.status < 300, 'status ' + r.status);
    assert.ok(!r.data.couponError, String(r.data.couponError));
    assert.ok(r.data.totals.coupon > 0);
  });

  it('rejects malformed cart lines', async () => {
    assert.equal((await g.post('/cart/price', { items: [{ product: 'x', variant: 'y', qty: 1 }] })).status, 400);
    assert.equal((await g.post('/cart/price', { items: [{ product: A.p._id, variant: A.v._id, qty: 0 }] })).status, 400);
  });
});

describe('checkout', () => {
  it('requires login', async () => {
    const r = await g.post('/orders', { items: [{ product: A.p._id, variant: A.v._id, qty: 1 }], addressId: '64b7f0c2a1b2c3d4e5f60718', paymentMethod: 'COD' });
    assert.equal(r.status, 401);
  });

  it('refuses more than the available stock', async () => {
    const c = await shopperWithAddress();
    const r = await c.post('/orders', { items: [{ product: A.p._id, variant: A.v._id, qty: A.v.stock + 50 }], addressId: c.addressId, paymentMethod: 'COD' });
    assert.ok(r.status >= 400 && r.status < 500, 'status ' + r.status);
    const after = (await g.get('/products/' + A.p.slug)).data.variants.find((v) => v._id === A.v._id);
    assert.equal(after.stock, A.v.stock, 'stock untouched by a failed order');
  });

  it("refuses someone else's address", async () => {
    const owner = await shopperWithAddress();
    const thief = await shopperWithAddress();
    const r = await thief.post('/orders', { items: [{ product: A.p._id, variant: A.v._id, qty: 1 }], addressId: owner.addressId, paymentMethod: 'COD' });
    assert.ok(r.status >= 400 && r.status < 500, 'status ' + r.status);
  });

  it('places a COD order, reserves stock, and keeps it private to the buyer', async () => {
    const c = await shopperWithAddress();
    const before = (await g.get('/products/' + B.p.slug)).data.variants.find((v) => v._id === B.v._id).stock;
    const r = await c.post('/orders', { items: [{ product: B.p._id, variant: B.v._id, qty: 1 }], addressId: c.addressId, paymentMethod: 'COD' });
    assert.ok(r.status < 300, JSON.stringify(r.data));
    const number = r.data.number;
    const after = (await g.get('/products/' + B.p.slug)).data.variants.find((v) => v._id === B.v._id).stock;
    assert.equal(after, before - 1);

    const mine = await c.get('/orders');
    assert.ok((mine.data.items ?? mine.data).some((o) => o.number === number));
    const other = await freshCustomer();
    assert.ok([403, 404].includes((await other.get('/orders/' + number)).status), 'other customers cannot read it');

    // The other brand never sees this sub-order; the right brand does.
    const order = (await c.get('/orders/' + number)).data;
    const sub = order.subOrders[0];
    const nour = await as('nour');
    assert.ok([403, 404].includes((await nour.get('/seller/orders/' + sub._id)).status));
    const kemet = await as('kemet');
    assert.equal((await kemet.get('/seller/orders/' + sub._id)).status, 200);

    // Customer can cancel before shipping; stock comes back.
    assert.ok((await c.post(`/orders/sub/${sub._id}/cancel`, { reason: 'Changed my mind' })).status < 300);
    const restored = (await g.get('/products/' + B.p.slug)).data.variants.find((v) => v._id === B.v._id).stock;
    assert.equal(restored, before);
  });

  it('InstaPay proof must be uploaded by the buyer', async () => {
    const c = await shopperWithAddress();
    const r = await c.post('/orders', { items: [{ product: B.p._id, variant: B.v._id, qty: 1 }], addressId: c.addressId, paymentMethod: 'INSTAPAY' });
    assert.ok(r.status < 300, JSON.stringify(r.data));
    const sub = (await c.get('/orders/' + r.data.number)).data.subOrders[0];
    assert.equal(sub.status, 'AWAITING_PAYMENT');
    // A file owned by someone else cannot be attached as proof.
    const stranger = await freshCustomer();
    const foreign = (await stranger.upload('private')).data;
    assert.equal((await c.post(`/orders/sub/${sub._id}/proof`, { file: foreign.url, referenceNo: 'REF' + Date.now() })).status, 400);
    const own = (await c.upload('private')).data;
    assert.ok((await c.post(`/orders/sub/${sub._id}/proof`, { file: own.url, referenceNo: 'REF' + Date.now() })).status < 300);
    await c.post(`/orders/sub/${sub._id}/cancel`, { reason: 'Test cleanup' });
  });
});

describe('order emails', () => {
  /** Places an order for one item from Kemet Studio; returns the buyer, the seller and the sub-order. */
  async function place(paymentMethod) {
    const c = await shopperWithAddress();
    const { number } = await c.ok('POST', '/orders', { items: [{ product: B.p._id, variant: B.v._id, qty: 1 }], addressId: c.addressId, paymentMethod });
    const sub = (await c.ok('GET', '/orders/' + number)).subOrders[0];
    return { c, sub, kemet: await as('kemet') };
  }
  const emailsTo = async (c, subject) => (await (await as('admin')).ok('GET', '/admin/outbox')).filter((m) => m.to === c.email && m.subject.includes(subject));

  it('emails the customer once when a COD order is confirmed and once when it is delivered', async () => {
    const { c, sub, kemet } = await place('COD');
    const confirmed = `Your order ${sub.number} is confirmed`;
    const delivered = `Your order ${sub.number} is delivered`;
    const move = (status, extra) => kemet.ok('POST', `/seller/orders/${sub._id}/status`, { status, ...extra });
    assert.equal((await emailsTo(c, confirmed)).length, 0);

    await move('CONFIRMED');
    const mails = await emailsTo(c, confirmed);
    assert.equal(mails.length, 1);
    assert.match(mails[0].html, /will be prepared for shipping/);
    assert.ok(mails[0].html.includes(`/en/account/orders/${sub.number.split('-')[0]}`), 'links to the order');

    await move('SHIPPED', { courier: 'Bosta', trackingNo: '123' });
    assert.equal((await emailsTo(c, delivered)).length, 0);
    await move('DELIVERED');
    assert.equal((await emailsTo(c, delivered)).length, 1);
    assert.equal((await emailsTo(c, confirmed)).length, 1);
  });

  it('emails the customer once when an InstaPay payment is confirmed', async () => {
    const { c, sub, kemet } = await place('INSTAPAY');
    const proof = (await c.upload('private')).data;
    await c.ok('POST', `/orders/sub/${sub._id}/proof`, { file: proof.url, referenceNo: 'REF' + Date.now() });
    await kemet.ok('POST', `/seller/orders/${sub._id}/payment/confirm`);
    const mails = await emailsTo(c, `Payment confirmed for ${sub.number}`);
    assert.equal(mails.length, 1);
    assert.match(mails[0].html, /Your order is confirmed/);
    await c.ok('POST', `/orders/sub/${sub._id}/cancel`, { reason: 'Test cleanup' });
  });
});

describe('deleting an account', () => {
  const pw = { password: 'Shopper123!' };
  const erase = (c, body = pw) => c.call('DELETE', '/account', body);

  it('needs the password, and refuses brands and admins', async () => {
    const c = await freshCustomer();
    assert.equal((await erase(c, { password: 'nope' })).status, 400);
    assert.equal((await erase(c, {})).status, 400);
    assert.equal((await erase(await as('nour'), { password: 'Seller123!' })).status, 403);
    assert.equal((await erase(await as('admin'), { password: 'Admin123!' })).status, 403);
    assert.equal((await c.get('/auth/me')).status, 200, 'still there');
  });

  it('waits for an open order, then erases who the person was but keeps the order', async () => {
    const c = await shopperWithAddress();
    const { number } = await c.ok('POST', '/orders', { items: [{ product: B.p._id, variant: B.v._id, qty: 1 }], addressId: c.addressId, paymentMethod: 'COD' });
    const sub = (await c.ok('GET', '/orders/' + number)).subOrders[0];
    assert.equal((await erase(c)).status, 400, 'order in progress');
    assert.equal((await client().login({ identifier: c.email, password: pw.password })) !== null, true, 'not left blocked');

    await c.ok('POST', `/orders/sub/${sub._id}/cancel`, { reason: 'Changed my mind' });
    const other = await client().login({ identifier: c.email, password: pw.password });
    assert.equal((await erase(c)).status, 200);
    assert.equal((await c.get('/auth/me')).status, 401, 'signed out here');
    assert.equal((await other.get('/auth/me')).status, 401, 'and on other devices');
    assert.equal((await other.post('/auth/refresh')).status, 401);
    assert.equal((await client().post('/auth/login', { identifier: c.email, password: pw.password })).status, 401);

    const seen = await (await as('kemet')).ok('GET', `/seller/orders/${sub._id}`);
    const text = JSON.stringify(seen);
    assert.ok(!text.includes(c.email) && !text.includes('01001234567') && !text.includes('Abbas El Akkad'), 'no personal details left');
    const admin = await as('admin');
    assert.equal((await admin.ok('GET', '/admin/outbox')).filter((m) => m.to === c.email).length, 0, 'emails erased');
  });

  it('frees the email address and phone number for a new account', async () => {
    const c = await freshCustomer();
    const { phone } = (await c.get('/auth/me')).data;
    assert.equal((await erase(c)).status, 200);
    const again = await client().post('/auth/register', { name: 'Back Again', email: c.email, phone, password: pw.password });
    assert.ok(again.status < 300, JSON.stringify(again.data));
  });
});

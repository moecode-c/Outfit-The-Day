// End-to-end tests on an Android device:  pnpm --filter mobile test:e2e
// Needs an installed build of the app that points at the API in $API, and a freshly seeded database behind it.
//   node e2e/run.mjs [words]   only tests whose name contains these words
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { adb, addPhoto, all, APP, capture, gone, hideKeyboard, launch, open, OUT, problems, screen, see, sh, sleep, stop, tap, type } from './device.mjs';

process.env.API ??= 'http://localhost:4000/api';
if (!/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(process.env.API)) throw new Error('These tests create orders: only run them against a local API.');
// adb calls block this process, so it does not notice that the API closed an idle connection. A short pause
// before each request lets it, instead of sending the request into a dead connection.
const send = globalThis.fetch;
globalThis.fetch = async (...a) => {
  await sleep(50);
  return send(...a);
};
const { as, freshCustomer, USERS } = await import('../../api/test/integration/client.mjs'); // the seed's demo accounts

const tests = [];
const test = (name, fn) => tests.push([name, fn]);
const assert = (ok, message) => {
  if (!ok) throw new Error(message);
};

/** Some lists come whole, others in pages. */
const list = (x) => x.items ?? x;

async function signIn(who) {
  const user = typeof who === 'string' ? USERS[who] : who;
  open('/login');
  await type('identifier', user.identifier);
  await type('password', user.password);
  await hideKeyboard();
  await tap('sign-in');
  await gone('sign-in');
}
/** A new installation: nobody signed in, empty bag, first-time settings. */
async function reset() {
  sh(`pm clear ${APP}`);
  launch();
  await see('tab-index', { timeout: 40_000 });
}

test('first start shows the shop, and every tab opens', async () => {
  await reset();
  await see('hero-cta');
  for (const t of ['shop', 'looks', 'bag', 'account', 'index']) {
    await tap(`tab-${t}`);
    await sleep(700);
    assert(screen().length > 5, `${t} is empty`);
  }
});

test('with animations removed and large text, pages still show their content', async () => {
  try {
    sh('settings put system font_scale 1.3');
    for (let i = 0; i < 4; i++) {
      stop(); // the settings are read when the app starts; a skipped entrance used to hide the content now and then
      launch();
      await tap('tab-shop', { timeout: 40_000 });
      await see(/^View all$/i, { timeout: 8000 });
    }
    const slug = list(await (await as('customer')).ok('GET', '/products?limit=1'))[0].slug;
    open(`/p/${slug}`);
    await see('add-to-bag');
    open('/login');
    await see('sign-in');
    const width = Number(sh('wm size').match(/\d+x\d+/g).pop().split('x')[0]);
    const cut = screen().filter((n) => n.text && n.x1 > 0 && n.x2 >= width);
    assert(!cut.length, `past the edge: ${cut.map((n) => n.text).join(', ')}`);
  } finally {
    sh('settings put system font_scale 1.0');
  }
});

test('a shopper finds a piece, signs in at checkout and pays cash on delivery', async () => {
  const shopper = await as('customer');
  const products = list(await shopper.ok('GET', '/products?limit=20'));
  let pick;
  for (const p of products) {
    const d = await shopper.ok('GET', `/products/${p.slug}`);
    const v = (d.product ?? d).variants.find((x) => x.stock > 3);
    if (v) { pick = { slug: p.slug, size: v.size }; break; }
  }
  const before = list(await shopper.ok('GET', '/orders')).length;
  open(`/p/${pick.slug}`);
  await tap('add-to-bag');
  await tap(`size-${pick.size}`);
  if (all('add-to-bag').length && !all('view-bag').length) await tap('add-to-bag');
  await tap('view-bag');
  await tap('checkout');
  await type('identifier', USERS.customer.identifier);
  await type('password', USERS.customer.password);
  await hideKeyboard();
  await tap('sign-in');
  await see('checkout-total', { timeout: 20_000 }); // back at checkout, with the bag kept
  for (let i = 0; i < 4 && !all('place-order').length; i++) await tap('continue');
  await tap('place-order');
  await see('order-placed', { timeout: 20_000 });
  assert(list(await shopper.ok('GET', '/orders')).length === before + 1, 'exactly one order must exist');
});

test('the session survives closing the app', async () => {
  stop();
  launch();
  await tap('tab-account', { timeout: 40_000 });
  await see('sign-out', { scroll: true });
});

test('Arabic turns the app around, and English turns it back', async () => {
  open('/account');
  await tap('pref-language', { scroll: true });
  await tap(/العربية/);
  await sleep(5000); // the app restarts to change direction
  let tabs = await see('tab-index', { timeout: 40_000 }).then(() => screen());
  const at = (id) => tabs.find((n) => n.id === id).x;
  assert(at('tab-index') > at('tab-account'), 'Home must be on the right in Arabic');
  await tap('pref-language', { scroll: true });
  await tap(/^English/);
  await sleep(5000);
  tabs = await see('tab-index', { timeout: 40_000 }).then(() => screen());
  assert(at('tab-index') < at('tab-account'), 'Home must be on the left in English');
});

test('without internet the app says so and recovers', async () => {
  sh('cmd connectivity airplane-mode enable');
  try {
    await sleep(1500);
    open('/c/shoes');
    await see(/No connection/i);
  } finally {
    sh('cmd connectivity airplane-mode disable');
  }
  await sleep(5000);
  await tap(/^Try again$/i);
  await gone(/No connection/i, 20_000);
});

test('signing out closes the private pages', async () => {
  open('/account');
  await tap('sign-out', { scroll: true });
  await see('hero-cta'); // signing out leads home
  open('/account');
  await see('tab-account');
  await gone('sign-out');
  open('/account/orders');
  await see('sign-in');
});

/** Opens pages one after another; each must draw, without an error screen, a crash or a JavaScript error. */
async function sweep(paths) {
  const bad = [];
  for (const p of paths) {
    open(p);
    await sleep(1100);
    let nodes = screen();
    if (nodes.length < 4 || nodes.some((n) => n.text === 'Loading')) {
      await sleep(1800);
      nodes = screen();
    }
    const text = nodes.map((n) => n.text).join(' | ');
    const why = nodes.length < 4 ? 'blank' : /Something went wrong|Page not found|undefined|NaN|\[object/.exec(text)?.[0] ?? problems()[0];
    if (why) {
      capture(`page${p}`);
      bad.push(`${p}: ${why}`);
    }
  }
  assert(!bad.length, bad.join('\n'));
}

test('every shop page opens', async () => {
  const c = await as('customer');
  const slug = list(await c.ok('GET', '/products?limit=1'))[0].slug;
  const look = list(await c.ok('GET', '/looks'))[0]._id;
  const brand = list(await c.ok('GET', '/brands'))[0];
  await sweep(['/', '/shop', '/looks', `/looks/${look}`, '/bag', '/women', '/men', '/kids', '/c/dresses', '/search', '/search?q=shirt', '/brands', `/brands/${brand.handle ?? brand.slug}`, `/p/${slug}`, '/pages/about', '/pages/returns', '/login', '/register', '/forgot', '/reset?token=x', '/sell']);
});

test('every account page opens', async () => {
  const c = await as('customer');
  await signIn('customer');
  const o = list(await c.ok('GET', '/orders'))[0].number;
  await sweep(['/account', '/account/orders', `/account/orders/${o}`, `/account/orders/${o}/invoice`, '/account/returns', '/account/addresses', '/account/wishlist', '/account/profile', '/account/notifications', '/bag']);
});

test('every seller page opens, and an order can be confirmed', async () => {
  const n = await as('nour');
  await signIn('nour');
  const orders = list(await n.ok('GET', '/seller/orders'));
  const product = list(await n.ok('GET', '/seller/products'))[0]._id;
  const invoice = (await n.ok('GET', '/seller/finance')).invoices?.[0]?._id;
  await sweep(['/seller', '/seller/orders', ...(orders[0] ? [`/seller/orders/${orders[0]._id}`] : []), '/seller/products', `/seller/products/${product}`, '/seller/products/new', '/seller/looks', '/seller/size-guides', '/seller/returns', '/seller/finance', ...(invoice ? [`/seller/finance/invoices/${invoice}`] : []), '/seller/store', '/seller/more']);
  const pending = orders.find((o) => o.status === 'PENDING');
  if (pending) {
    open(`/seller/orders/${pending._id}`);
    await tap('advance', { scroll: true });
    await sleep(2000);
    assert((await n.ok('GET', `/seller/orders/${pending._id}`)).status !== 'PENDING', 'the order must have moved on');
  }
});

test('every admin page opens', async () => {
  const a = await as('admin');
  await signIn('admin');
  const order = list(await a.ok('GET', '/admin/orders'))[0]?._id;
  const seller = list(await a.ok('GET', '/admin/sellers'))[0]._id;
  await sweep(['/admin', '/admin/orders', ...(order ? [`/admin/orders/${order}`] : []), '/admin/products', '/admin/sellers', `/admin/sellers/${seller}`, '/admin/users', '/admin/returns', '/admin/reviews', '/admin/coupons', '/admin/categories', '/admin/content', '/admin/shipping', '/admin/finance', '/admin/reports', '/admin/settings', '/admin/admins', '/admin/outbox', '/admin/more']);
});

test('a customer can delete their account from the phone', async () => {
  const email = `gone-${randomUUID().slice(0, 8)}@otd.test`;
  await reset();
  open('/register');
  await type('name', 'Leaving Soon');
  await type('email', email);
  await type('phone', `010${String(Date.now()).slice(-8)}`);
  await type('password', 'Leaving123!');
  await hideKeyboard();
  await tap('register', { scroll: true });
  await gone('register', 20_000);
  open('/account/profile');
  await tap('delete-account', { scroll: true });
  await type('delete-password', 'Leaving123!'); // the button stays above the keyboard
  await tap('delete-confirm');
  await gone('delete-confirm', 20_000);
  open('/login');
  await type('identifier', email);
  await type('password', 'Leaving123!');
  await hideKeyboard();
  await tap('sign-in');
  await sleep(2500);
  await see('sign-in'); // refused: the account no longer exists
});

/** Picks the test picture in whichever picker this Android version has. */
async function choosePhoto() {
  const photo = /Photo taken|otd-proof/i;
  await see(photo, { timeout: 20_000 });
  let seen = [];
  for (let i = 0; i < 6; i++) {
    await sleep(1500); // older pickers move the pictures while they load
    seen = all(photo);
    if (!seen.length) return;
    // They also name the picture on the small preview button in its corner: the picture is below and beside it.
    const item = seen.find((n) => !/preview/i.test(n.text)) ?? { x: seen[0].x - 130, y: seen[0].y + 150 };
    // The picker of Android 11 can ignore adb's instant tap: then try a finger-long press, then the keyboard.
    if (i % 3 === 0) sh(`input tap ${item.x} ${item.y}`);
    else if (i % 3 === 1) sh(`input swipe ${item.x} ${item.y} ${item.x} ${item.y} 120`);
    else {
      for (let k = 0; k < 12 && !all(photo).some((n) => n.focused); k++) sh(`input keyevent ${k % 4 === 3 ? 20 : 61}`); // down, tab
      sh('input keyevent 66');
    }
    await sleep(1000);
    if (all(/^(Done|Add)/).length) await tap(/^(Done|Add)/); // newer pickers ask to confirm
  }
  await sleep(1500);
  assert(!all(photo).length, `the picture cannot be picked: ${JSON.stringify(seen)}`);
}

let paid; // the order of the next test, which the seller then handles
test('a new shopper uses a coupon and sends an InstaPay proof', async () => {
  const c = await freshCustomer();
  const gov = list(await c.ok('GET', '/geo/governorates'))[0];
  await c.ok('POST', '/account/addresses', { fullName: 'Test Shopper', phone: '01012345678', governorate: gov._id, city: 'Nasr City', area: 'Zone 1', street: '9 Abbas El Akkad', building: '3' });
  const n = await as('nour');
  const mine = list(await n.ok('GET', '/seller/products'));
  let pick;
  for (const p of mine) {
    const d = await c.call('GET', `/products/${p.slug}`);
    if (d.status !== 200) continue; // not on sale
    const v = (d.data.product ?? d.data).variants?.find((x) => x.stock > 2);
    if (v) { pick = { slug: p.slug, size: v.size }; break; }
  }
  addPhoto(path.join(OUT, '../assets/images/splash.png'));
  await reset();
  await signIn({ identifier: c.email, password: 'Shopper123!' });
  open(`/p/${pick.slug}`);
  await tap('add-to-bag');
  await tap(`size-${pick.size}`);
  if (all('add-to-bag').length && !all('view-bag').length) await tap('add-to-bag');
  await tap('view-bag');
  await see('coupon', { scroll: true });
  await type('coupon', 'WELCOME10');
  sh('input keyevent 66');
  await see(/WELCOME10/);
  await gone('coupon');
  await hideKeyboard();
  await tap('checkout');
  await see('checkout-total', { timeout: 20_000 });
  await tap('continue');
  await tap(/InstaPay/i);
  await tap('continue');
  await see(/WELCOME10/, { scroll: true });
  await tap('place-order');
  await see('order-placed', { timeout: 20_000 });
  const order = await c.ok('GET', `/orders/${list(await c.ok('GET', '/orders'))[0].number}`);
  assert(order.totals.coupon > 0, 'the coupon must count');
  await tap('file-input', { scroll: true });
  await tap('source-photos');
  await choosePhoto();
  await gone(/Uploading/i, 20_000);
  await see('proof-ref', { scroll: true });
  await type('proof-ref', `REF${Date.now()}`); // a reference can be used only once
  await hideKeyboard();
  await tap('submit-proof', { scroll: true });
  await gone('submit-proof', 20_000);
  paid = (await c.ok('GET', `/orders/${order.number}`)).subOrders[0];
  assert(paid.paymentStatus === 'PROOF_SUBMITTED', `the proof must have arrived, not ${paid.paymentStatus}`);
});

test('a seller checks the InstaPay payment and prints the packing slip', async () => {
  assert(paid, 'needs the test before it');
  await reset();
  await signIn('nour');
  open(`/seller/orders/${paid._id}`);
  await tap('confirm-payment', { scroll: true });
  await gone('confirm-payment', 20_000);
  const s = await (await as('nour')).ok('GET', `/seller/orders/${paid._id}`);
  assert(s.paymentStatus === 'CONFIRMED', `the payment must be confirmed, not ${s.paymentStatus}`);
  await tap('packing-slip');
  await see(/Save as PDF|Select a printer/i, { timeout: 25_000 }); // Android's own print screen
  sh('input keyevent 4');
  await see('packing-slip');
});

const only = process.argv.slice(2).join(' ').toLowerCase();
const scales = ['window_animation_scale', 'transition_animation_scale', 'animator_duration_scale'];
const old = scales.map((s) => sh(`settings get global ${s}`).trim());
scales.forEach((s) => sh(`settings put global ${s} 0`));
sh('cmd uimode night no');
// A freshly started emulator answers before its network is up.
for (let i = 0; i < 30; i++) {
  if (/ 0% packet loss/.test(sh('ping -c 1 -W 1 10.0.2.2 || true'))) break;
  await sleep(1000);
}
adb('logcat', '-c');
if (only) launch();
let failed = 0;
for (const [name, fn] of tests.filter(([n]) => n.toLowerCase().includes(only))) {
  const from = Date.now();
  try {
    await fn();
    const crash = problems();
    assert(!crash.length, crash.slice(0, 5).join('\n'));
    console.log(`✓ ${name} (${Math.round((Date.now() - from) / 1000)}s)`);
  } catch (e) {
    failed++;
    console.log(`✗ ${name}\n  ${String(e.message).replace(/\n/g, '\n  ')}\n  screenshot: ${path.relative(process.cwd(), capture(name))}.png`);
    for (const l of problems().slice(0, 10)) console.log('  ' + l);
    await hideKeyboard();
  }
}
scales.forEach((s, i) => sh(`settings put global ${s} ${/^[\d.]+$/.test(old[i]) ? old[i] : 1}`));
console.log(failed ? `\n${failed} failed. Screenshots: ${OUT}` : '\nAll passed');
process.exitCode = failed ? 1 : 0;

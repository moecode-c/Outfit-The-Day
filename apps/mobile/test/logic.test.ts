import { joinBags } from '@otd/shared';
import { safeNext, toAppPath } from '@/lib/links';
import { egpInput, fromEgp } from '@/panel/money';
import { esc } from '@/panel/packing-slip';
import { addSizes, fromProduct, newVariant, toBody } from '@/panel/product-form';
import { parseHtml } from '@/shop/html';
import { isoDay, toNumberText } from '@/ui/form';

describe('links from emails, banners and notifications', () => {
  it.each([
    ['https://otd.test/ar/account/orders/OTD-1?new=1', '/account/orders/OTD-1?new=1'],
    ['/en/p/linen-coat', '/p/linen-coat'],
    ['/en', '/'],
    ['https://otd.test', '/'],
    ['/englishwear', '/englishwear'], // not a language prefix
    ['otd:///verify?token=x', '/verify?token=x'],
    ['//evil.test/x', null],
    ['javascript:alert(1)', null],
  ])('%s → %s', (link, path) => expect(toAppPath(link)).toBe(path));

  it('never sends people outside the app after signing in', () => {
    expect(safeNext('/checkout')).toBe('/checkout');
    for (const bad of ['//evil.test', 'https://evil.test', '', undefined, ['/a']]) expect(safeNext(bad)).toBeNull();
  });
});

describe('typing numbers', () => {
  it('reads Arabic digits', () => {
    expect(toNumberText('١٢٣', true)).toBe('123');
    expect(toNumberText('١٢٫٥', 'decimal')).toBe('12.5');
  });
  it('keeps out anything that is not part of the number', () => {
    expect(toNumberText('1a2-3', true)).toBe('123');
    expect(toNumberText('1.2.3', 'decimal')).toBe('1.23');
    expect(toNumberText('-5', 'signed')).toBe('-5');
  });
  it('turns pounds into piasters without rounding errors', () => {
    expect(fromEgp('19.99')).toBe(1999);
    expect(fromEgp('1.15')).toBe(115);
    expect(fromEgp('')).toBeNull();
    expect(fromEgp('.')).toBeNull();
    expect(egpInput(1999)).toBe('19.99');
    expect(egpInput(null)).toBe('');
  });
  it('writes a day on the local calendar', () => expect(isoDay(new Date(2026, 0, 5))).toBe('2026-01-05'));
});

describe('the product form', () => {
  it('adds only the sizes a colour does not have, whatever separates them', () => {
    const have = [newVariant('a', 'S'), newVariant('b', 'M')];
    expect(addSizes(have, 'a', 's، M,L L').filter((v) => v.colorKey === 'a').map((v) => v.size)).toEqual(['S', 'M', 'L']);
  });

  it('sends an untouched product back exactly as it was', () => {
    const p = {
      category: { _id: 'c1' }, department: 'MEN', title: { en: 'Coat', ar: 'معطف' }, price: 123_450, sizeGuide: null, specs: [],
      colors: [{ _id: 'k1', name: { en: 'Navy', ar: 'كحلي' }, hex: '#112', family: 'navy', images: ['/uploads/a.webp'] }],
      variants: [{ _id: 'v1', color: 'k1', size: 'M', sku: 'X1', stock: 4, price: null }],
    };
    const body = toBody(fromProduct(p), false);
    expect(body).toMatchObject({ category: 'c1', price: 123_450, sizeGuide: null, submit: false });
    expect(body.variants).toEqual([{ key: 'v1', colorKey: 'k1', size: 'M', sku: 'X1', stock: 4, prevStock: 4, price: null }]);
  });
});

describe('text written by other people', () => {
  it('cannot add code to a printed packing slip', () => {
    expect(esc('<img src=x onerror="a()">&')).not.toMatch(/[<>"]/);
  });
  it('is read from page HTML as plain blocks', () => {
    const b = parseHtml('<h2>Returns</h2><p>Within <strong>14 days</strong> &amp; free.<script>bad()</script></p><ul><li>One</li></ul>');
    expect(b.map((x) => x.kind)).toEqual(['h', 'p', 'li']);
    expect(b[1].spans.map((s) => s.text).join('')).toContain('14 days & free.');
    expect(JSON.stringify(b)).not.toContain('bad()');
  });
});

describe('the bag on two devices', () => {
  const coat = { product: 'p1', variant: 'v1', qty: 1 };
  const bag = { product: 'p2', variant: 'v2', qty: 2 };
  it('does not bring back what was bought or removed on the other device', () => {
    expect(joinBags([], [coat], true)).toEqual([]);
    expect(joinBags([bag], [coat, bag], true)).toEqual([bag]);
  });
  it('keeps what was added as a guest or while offline', () => {
    expect(joinBags([bag], [coat, { ...bag, qty: 1 }], false)).toEqual([bag, coat]);
  });
});

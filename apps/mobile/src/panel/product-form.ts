import { egpInput, fromEgp } from './money';

export const FAMILIES: Record<string, string> = { black: '#111111', white: '#ffffff', grey: '#888888', beige: '#d9c7a7', brown: '#6b4a34', red: '#b3261e', pink: '#e8a5b3', orange: '#d9742b', yellow: '#e8c93a', green: '#3f6b48', blue: '#3a68a8', navy: '#1c2a4a', purple: '#6a4c93', gold: '#c5a14a', silver: '#c0c0c0', multi: '#999999' };
export type L2 = { en: string; ar: string };
export type Color = { key: string; name: L2; hex: string; family: string; images: string[] };
/** `id` only tells rows apart on screen; `key` is the server's, on sizes it already has. */
export type Variant = { id: string; key?: string; colorKey: string; size: string; sku: string; stock: string; prevStock?: number; price: string };
export type Form = { category: string; department: string; title: L2; description: L2; material: L2; care: L2; price: string; sizeGuide: string; specs: { label: L2; value: L2 }[]; colors: Color[]; variants: Variant[] };

const none = (): L2 => ({ en: '', ar: '' });
export const uid = () => 'c' + Math.random().toString(36).slice(2, 9);
export const newVariant = (colorKey: string, size = ''): Variant => ({ id: uid(), colorKey, size, sku: '', stock: '0', price: '' });
export const newColor = (): Color => ({ key: uid(), name: none(), hex: '#888888', family: 'grey', images: [] });

export function fromProduct(p?: any): Form {
  if (!p) {
    const key = uid();
    return {
      category: '', department: 'WOMEN', title: none(), description: none(), material: none(), care: none(), price: '', sizeGuide: '', specs: [],
      colors: [{ key, name: { en: 'Black', ar: 'أسود' }, hex: '#111111', family: 'black', images: [] }],
      variants: ['S', 'M', 'L'].map((s) => newVariant(key, s)),
    };
  }
  return {
    category: String(p.category?._id ?? p.category ?? ''), department: p.department, title: p.title, description: p.description ?? none(), material: p.material ?? none(), care: p.care ?? none(),
    price: egpInput(p.price), sizeGuide: p.sizeGuide ? String(p.sizeGuide?._id ?? p.sizeGuide) : '', specs: p.specs ?? [],
    colors: p.colors.map((c: any) => ({ key: String(c._id), name: c.name, hex: c.hex || '#000000', family: c.family || 'black', images: c.images })),
    variants: p.variants.map((v: any) => ({ id: String(v._id), key: String(v._id), colorKey: String(v.color), size: v.size, sku: v.sku ?? '', stock: String(v.stock), prevStock: v.stock, price: egpInput(v.price) })),
  };
}

/** Adds the sizes in "S, M, L" that this colour does not have yet. */
export function addSizes(variants: Variant[], colorKey: string, text: string): Variant[] {
  const have = new Set(variants.filter((v) => v.colorKey === colorKey).map((v) => v.size.trim().toUpperCase()));
  const fresh = text.split(/[,،\s]+/).map((s) => s.trim()).filter((s) => s && !have.has(s.toUpperCase()) && have.add(s.toUpperCase()));
  return [...variants, ...fresh.map((s) => newVariant(colorKey, s))];
}

export const toBody = (f: Form, submit: boolean) => ({
  category: f.category, department: f.department, title: f.title, description: f.description, material: f.material, care: f.care,
  specs: f.specs.filter((s) => s.label?.en || s.label?.ar),
  price: fromEgp(f.price) ?? 0, sizeGuide: f.sizeGuide || null, colors: f.colors,
  variants: f.variants.map((v) => ({ key: v.key, colorKey: v.colorKey, size: v.size, sku: v.sku, stock: Number(v.stock) || 0, prevStock: v.prevStock, price: fromEgp(v.price) })),
  submit,
});

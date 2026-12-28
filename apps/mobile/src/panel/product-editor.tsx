import { tx } from '@otd/shared';
import { usePreventRemove, useNavigation, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { api, post, put } from '@/lib/api';
import { useAction, useLoad, useUploading } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { Swatch } from '@/shop/filters';
import { ProductStatus } from '@/shop/status';
import { Button, Card, confirm, DateInput, ErrorText, Field, hair, I18nInput, Icon, ImagesInput, Input, Label, Notice, PageTitle, Screen, Section, Select, Sheet, T, Tap, TextLink, toast } from '@/ui';
import { egpInput, fromEgp } from './money';
import { addSizes, type Color, FAMILIES, type Form, fromProduct, newColor, newVariant, toBody, type Variant } from './product-form';

const DEPTS = ['WOMEN', 'MEN', 'KIDS', 'UNISEX'];

export function ProductEditor({ product, right, onSaved, load, extra }: { product?: any; right?: React.ReactNode; onSaved?: () => void; load?: any; extra?: React.ReactNode }) {
  const t = useTranslations('seller');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const c = useColors();
  const router = useRouter();
  const nav = useNavigation();
  const cats = useLoad<any[]>(() => api('/categories'), [], { focus: false });
  const guides = useLoad<any[]>(() => api('/seller/size-guides'), []);
  const [f, setF] = useState<Form>(() => fromProduct(product));
  const [saved, setSaved] = useState(f);
  const [sizes, setSizes] = useState('XS, S, M, L, XL');
  const [editing, setEditing] = useState<string | null>(null); // a size
  const { busy, error, run } = useAction();
  const uploading = useUploading();
  const leaving = useRef(false);
  const set = (p: Partial<Form>) => setF((x) => ({ ...x, ...p }));
  const setColor = (key: string, p: Partial<Color>) => setF((x) => ({ ...x, colors: x.colors.map((y) => (y.key === key ? { ...y, ...p } : y)) }));
  const setVariant = (id: string, p: Partial<Variant>) => setF((x) => ({ ...x, variants: x.variants.map((v) => (v.id === id ? { ...v, ...p } : v)) }));
  const setSpec = (i: number, p: any) => setF((x) => ({ ...x, specs: x.specs.map((s, k) => (k === i ? { ...s, ...p } : s)) }));

  usePreventRemove(f !== saved && !busy, ({ data }) => {
    if (leaving.current) return nav.dispatch(data.action);
    void confirm(ta('discard'), { text: ta('discardText'), yes: ta('leave'), no: ta('keepEditing') }).then((yes) => {
      if (yes) nav.dispatch(data.action);
    });
  });

  const live = ['LIVE', 'HIDDEN'].includes(product?.status);
  const save = (submit: boolean) =>
    run(async () => {
      const body = toBody(f, submit);
      const p = product ? await put(`/seller/products/${product._id}`, body) : await post('/seller/products', body);
      const next = fromProduct(p); // the next save compares with the stock this one left
      setF(next);
      setSaved(next);
      leaving.current = true;
      toast(tc('done'));
      if (!product) setTimeout(() => router.replace(`/seller/products/${p._id}`), 0);
      else {
        leaving.current = false;
        onSaved?.();
      }
    });

  const all = cats.data ?? [];
  const options = all.filter((x) => !x.parent).flatMap((r) => [{ value: r._id, label: tx(r.name, locale) }, ...all.filter((x) => String(x.parent) === r._id).map((x) => ({ value: x._id, label: `— ${tx(x.name, locale)}` }))]);
  const v = f.variants.find((x) => x.id === editing);

  return (
    <Screen
      load={load}
      title={product ? tx(product.title, locale) || t('editProduct') : t('newProduct')}
      large={<PageTitle>{product ? tx(product.title, locale) || t('editProduct') : t('newProduct')}</PageTitle>}
      fallback="/seller/products"
      right={right}
      footer={
        <View style={{ gap: 10 }}>
          <ErrorText error={error} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {/* On a live product this would take it off sale; on a hidden one it does nothing. */}
            {!live && <Button variant="outline" style={{ flex: 1 }} disabled={uploading || busy} onPress={() => void save(false)} testID="save-draft">{t('saveDraft')}</Button>}
            <Button style={{ flex: 1.3 }} loading={busy} disabled={uploading} onPress={() => void save(true)} testID="save-product">{live ? t('saveChanges') : t('submitReview')}</Button>
          </View>
        </View>
      }
    >
      {product && <View style={{ gap: 8, marginBottom: 18 }}><ProductStatus s={product.status} />{product.status === 'REJECTED' && !!product.statusReason && <T size={14} tone="danger">{product.statusReason}</T>}</View>}
      <Notice>{t('reviewNote')}</Notice>

      <Section title={t('basics')}>
        <View style={{ gap: 26 }}>
          <I18nInput label={t('title')} value={f.title} onChange={(title) => set({ title })} required />
          <I18nInput label={t('description')} value={f.description} onChange={(description) => set({ description })} textarea />
          <Select label={t('category')} value={f.category} onChange={(category) => set({ category })} options={options} testID="category" />
          <Select label={t('department')} value={f.department} onChange={(department) => set({ department })} options={DEPTS.map((d) => ({ value: d, label: ta(`dept.${d}`) }))} />
          <Input label={t('basePrice')} number="decimal" dir="ltr" value={f.price} onChangeText={(price) => set({ price })} testID="price" />
          <I18nInput label={t('material')} value={f.material} onChange={(material) => set({ material })} />
          <I18nInput label={t('care')} value={f.care} onChange={(care) => set({ care })} />
          <Select label={t('sizeGuide')} value={f.sizeGuide} onChange={(sizeGuide) => set({ sizeGuide })} options={[{ value: '', label: tc('none') }, ...(guides.data ?? []).map((g) => ({ value: g._id, label: g.name }))]} />
        </View>
      </Section>

      <Section title={t('colors')} right={<TextLink onPress={() => set({ colors: [...f.colors, newColor()] })}>{`+ ${t('addColor')}`}</TextLink>}>
        <View style={{ gap: 18 }}>
          {f.colors.map((x) => (
            <Card key={x.key} style={{ gap: 24 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Swatch hex={x.hex} size={34} />
                <T weight={600} style={{ flex: 1 }}>{tx(x.name, locale) || '—'}</T>
                {f.colors.length > 1 && <TextLink tone="muted" onPress={() => set({ colors: f.colors.filter((y) => y.key !== x.key), variants: f.variants.filter((y) => y.colorKey !== x.key) })}>{tc('remove')}</TextLink>}
              </View>
              <I18nInput label={t('colorName')} value={x.name} onChange={(name) => setColor(x.key, { name })} />
              <Field label={t('family')}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {Object.entries(FAMILIES).map(([k, hex]) => <Tap key={k} haptic onPress={() => setColor(x.key, { family: k, hex })} accessibilityLabel={k} accessibilityState={{ selected: x.family === k }}><Swatch hex={hex} size={36} on={x.family === k} /></Tap>)}
                </View>
              </Field>
              <Input label="Hex" dir="ltr" autoCapitalize="none" autoCorrect={false} maxLength={7} value={x.hex} onChangeText={(s) => setColor(x.key, { hex: `#${s.replace(/[^0-9a-f]/gi, '').slice(0, 6)}` })} />
              <Field label={t('photos')} hint={ta('photoHint')}><ImagesInput value={x.images} onChange={(images) => setColor(x.key, { images })} /></Field>
              <Field label={t('variants')}>
                <View>
                  {f.variants.filter((y) => y.colorKey === x.key).map((y) => (
                    <View key={y.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 58, borderBottomWidth: hair, borderColor: c.line }}>
                      <Tap onPress={() => setEditing(y.id)} style={{ flex: 1, minHeight: 48, justifyContent: 'center' }} accessibilityLabel={`${ta('editVariant')} ${y.size}`}>
                        <T size={15.5} weight={600}>{y.size || '—'}</T>
                        {(!!y.price || !!y.sku) && <T size={12.5} tone="muted" numberOfLines={1}>{[y.price && `${y.price} EGP`, y.sku].filter(Boolean).join(' · ')}</T>}
                      </Tap>
                      <Label size={9.5} tone="muted">{t('stock')}</Label>
                      <View style={{ width: 78 }}><Input box number accessibilityLabel={`${t('stock')} ${y.size}`} value={y.stock} selectTextOnFocus onChangeText={(stock) => setVariant(y.id, { stock })} /></View>
                      <Tap onPress={() => setEditing(y.id)} hitSlop={10} accessibilityLabel={ta('editVariant')}><Icon name="edit" size={18} color={c.muted} /></Tap>
                    </View>
                  ))}
                  <View style={{ gap: 14, paddingTop: 18 }}>
                    <Input accessibilityLabel={t('sizes')} dir="ltr" value={sizes} onChangeText={setSizes} right={<TextLink onPress={() => set({ variants: addSizes(f.variants, x.key, sizes) })}>{t('generate')}</TextLink>} />
                    <TextLink onPress={() => { const n = newVariant(x.key); set({ variants: [...f.variants, n] }); setEditing(n.id); }}>{`+ ${t('addSize')}`}</TextLink>
                  </View>
                </View>
              </Field>
            </Card>
          ))}
        </View>
      </Section>

      <Section title={t('specs')} right={<TextLink onPress={() => set({ specs: [...f.specs, { label: { en: '', ar: '' }, value: { en: '', ar: '' } }] })}>{`+ ${t('addSpec')}`}</TextLink>}>
        <View style={{ gap: 14 }}>
          {!f.specs.length && <T tone="muted">—</T>}
          {f.specs.map((s, i) => (
            <Card key={i} style={{ gap: 18 }}>
              <I18nInput label={t('label')} value={s.label} onChange={(label) => setSpec(i, { label })} />
              <I18nInput label={t('value')} value={s.value} onChange={(value) => setSpec(i, { value })} />
              <TextLink tone="muted" onPress={() => set({ specs: f.specs.filter((_, k) => k !== i) })}>{tc('remove')}</TextLink>
            </Card>
          ))}
        </View>
      </Section>
      {extra}

      <Sheet open={!!v} onClose={() => setEditing(null)} title={ta('editVariant')} footer={<Button full onPress={() => setEditing(null)}>{tc('done')}</Button>}>
        {v && (
          <View style={{ gap: 22, paddingBottom: 22 }}>
            <Input label={ta('sizeOf')} value={v.size} onChangeText={(size) => setVariant(v.id, { size })} placeholder="M" autoCapitalize="characters" />
            <Input label={t('stock')} number value={v.stock} onChangeText={(stock) => setVariant(v.id, { stock })} />
            <Input label={t('priceOverride')} number="decimal" dir="ltr" value={v.price} onChangeText={(price) => setVariant(v.id, { price })} placeholder={f.price} />
            <Input label={t('sku')} dir="ltr" autoCapitalize="characters" autoCorrect={false} value={v.sku} onChangeText={(sku) => setVariant(v.id, { sku })} />
            <TextLink tone="danger" onPress={() => { setEditing(null); set({ variants: f.variants.filter((x) => x.id !== v.id) }); }}>{tc('remove')}</TextLink>
          </View>
        )}
      </Sheet>
    </Screen>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
/** The seller's own clock, not UTC. */
const toLocal = (x?: string | null) => {
  if (!x) return '';
  const d = new Date(x);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fromLocal = (v: string) => {
  const [y, mo, d, h, mi] = v.split(/[-T:]/).map(Number);
  return new Date(y, mo - 1, d, h, mi).toISOString();
};

export function DiscountPanel({ product, onSaved }: { product: any; onSaved: () => void }) {
  const t = useTranslations('seller');
  const tc = useTranslations('common');
  const d = product.discount ?? {};
  const [f, setF] = useState({ type: (d.type ?? '') as string, value: d.type === 'FIXED_PRICE' ? egpInput(d.value) : String(d.value ?? ''), startsAt: toLocal(d.startsAt), endsAt: toLocal(d.endsAt) });
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      await put(`/seller/products/${product._id}/discount`, {
        type: f.type || null, value: !f.type ? null : f.type === 'PERCENT' ? Number(f.value) : fromEgp(f.value),
        startsAt: f.startsAt ? fromLocal(f.startsAt) : null, endsAt: f.endsAt ? fromLocal(f.endsAt) : null,
      });
      toast(tc('done'));
      onSaved();
    });
  return (
    <Section title={t('discount')}>
      <View style={{ gap: 24 }}>
        <Select label={t('discountType')} value={f.type} onChange={(type) => setF({ ...f, type })} options={[{ value: '', label: t('noDiscount') }, { value: 'PERCENT', label: t('percent') }, { value: 'FIXED_PRICE', label: t('fixedPrice') }]} />
        {!!f.type && (
          <>
            <Input label={f.type === 'PERCENT' ? '%' : 'EGP'} number="decimal" dir="ltr" value={f.value} onChangeText={(value) => setF({ ...f, value })} />
            <DateInput time clearable label={t('startsAt')} value={f.startsAt} onChange={(startsAt) => setF({ ...f, startsAt })} />
            <DateInput time clearable label={t('endsAt')} value={f.endsAt} onChange={(endsAt) => setF({ ...f, endsAt })} />
          </>
        )}
        <ErrorText error={error} />
        <Button variant="outline" full loading={busy} onPress={() => void save()}>{tc('save')}</Button>
      </View>
    </Section>
  );
}

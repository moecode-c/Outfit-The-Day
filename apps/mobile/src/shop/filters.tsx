import { sortSizes, tx } from '@otd/shared';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { Button, Check, hair, Icon, Input, Label, Sheet, T, Tap, TextLink } from '@/ui';

export type Params = Record<string, string>;

const HEX: Record<string, string> = {
  black: '#0a0a0a', white: '#f7f7f5', grey: '#8a8a8a', beige: '#d8c9b4', brown: '#7a5a40', red: '#a83232', pink: '#e7b6c1', orange: '#d9822b',
  yellow: '#e5c84a', green: '#5b6e3c', blue: '#3b5fa3', navy: '#1f2a44', purple: '#6b4c8a', gold: '#c9a54a', silver: '#c0c0c0',
};
const WHEEL = ['#a83232', '#d9822b', '#e5c84a', '#5b6e3c', '#3b5fa3', '#6b4c8a'];

/** A colour the shopper can pick; "multi" is a little wheel. */
export function Swatch({ color, hex, size = 30, on, off }: { color?: string; hex?: string; size?: number; on?: boolean; off?: boolean }) {
  const c = useColors();
  const inner = size - 8;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center', opacity: off ? 0.35 : 1 }}>
      {color === 'multi' ? (
        <Svg width={inner} height={inner} viewBox="-1 -1 2 2">
          {WHEEL.map((f, i) => {
            const a = (i / 6) * 2 * Math.PI;
            const b = ((i + 1) / 6) * 2 * Math.PI;
            return <Path key={f} fill={f} d={`M0 0L${Math.cos(a)} ${Math.sin(a)}A1 1 0 0 1 ${Math.cos(b)} ${Math.sin(b)}Z`} />;
          })}
        </Svg>
      ) : (
        <View style={{ width: inner, height: inner, borderRadius: inner / 2, backgroundColor: hex ?? HEX[color ?? ''] ?? c.wash, borderWidth: hair, borderColor: c.subtle }} />
      )}
    </View>
  );
}

const KEYS = ['size', 'color', 'seller', 'minPrice', 'maxPrice', 'onSale', 'inStock', 'rating'];
export const activeCount = (p: Params) => KEYS.filter((k) => p[k]).length;
export const cleared = (p: Params): Params => Object.fromEntries(Object.entries(p).filter(([k]) => !KEYS.includes(k)));
export const withParam = (p: Params, patch: Record<string, string | null | undefined>): Params => Object.fromEntries(Object.entries({ ...p, ...patch }).filter(([, v]) => v)) as Params;

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={{ gap: 14 }}>
    <Label>{title}</Label>
    {children}
  </View>
);

/** Every change is applied right away, so the button at the bottom always knows how many pieces are left. */
export function FilterSheet({ open, onClose, params, onChange, facets, total, hideSeller }: { open: boolean; onClose: () => void; params: Params; onChange: (p: Params) => void; facets: any; total: number; hideSeller?: boolean }) {
  const t = useTranslations('shop');
  const locale = useLocale();
  const c = useColors();
  const [min, setMin] = useState(params.minPrice ?? '');
  const [max, setMax] = useState(params.maxPrice ?? '');
  useEffect(() => {
    setMin(params.minPrice ?? '');
    setMax(params.maxPrice ?? '');
  }, [params.minPrice, params.maxPrice, open]);
  const set = (patch: Record<string, string | null>) => onChange(withParam(params, patch));
  const list = (k: string) => (params[k] ?? '').split(',').filter(Boolean);
  const toggle = (k: string, v: string) => {
    const cur = list(k);
    set({ [k]: (cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]).join(',') || null });
  };
  // A size picked earlier can drop out of the facets; it must stay visible to be taken off again.
  const withPicked = (found: any[] | undefined, k: string) => [...(found ?? []), ...list(k).filter((v) => !(found ?? []).some((f) => f._id === v)).map((v) => ({ _id: v }))];
  const sizes = withPicked(facets?.sizes, 'size').sort((a: any, b: any) => sortSizes(a._id, b._id));
  const colors = withPicked(facets?.colors, 'color');
  const price = () => {
    if (min !== (params.minPrice ?? '') || max !== (params.maxPrice ?? '')) set({ minPrice: min || null, maxPrice: max || null });
  };
  return (
    <Sheet
      open={open}
      onClose={() => { price(); onClose(); }}
      title={t('filters')}
      tall
      footer={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
          {activeCount(params) > 0 && <TextLink onPress={() => onChange(cleared(params))}>{t('clear')}</TextLink>}
          <Button style={{ flex: 1 }} onPress={() => { price(); onClose(); }} testID="show-results">{`${t('showResults')} (${total.toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-EG')})`}</Button>
        </View>
      }
    >
      <View style={{ gap: 34, paddingBottom: 32 }}>
        {sizes.length > 0 && (
          <Block title={t('size')}>
            <View style={s.wrap}>
              {sizes.map((x: any) => {
                const on = list('size').includes(x._id);
                return (
                  <Tap key={x._id} haptic onPress={() => toggle('size', x._id)} accessibilityState={{ selected: on }} style={[s.size, { borderColor: on ? c.ink : c.line, backgroundColor: on ? c.ink : 'transparent' }]}>
                    <T size={13} tone={on ? 'canvas' : 'ink'}>{x._id}</T>
                  </Tap>
                );
              })}
            </View>
          </Block>
        )}
        {colors.length > 0 && (
          <Block title={t('colour')}>
            <View style={[s.wrap, { gap: 10 }]}>
              {colors.map((x: any) => (
                <Tap key={x._id} haptic onPress={() => toggle('color', x._id)} accessibilityLabel={x._id} accessibilityState={{ selected: list('color').includes(x._id) }}>
                  <Swatch color={x._id} size={38} on={list('color').includes(x._id)} />
                </Tap>
              ))}
            </View>
          </Block>
        )}
        <Block title={t('price')}>
          <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
            <View style={{ flex: 1 }}><Input number placeholder={t('min')} accessibilityLabel={t('min')} value={min} onChangeText={setMin} onEndEditing={price} /></View>
            <T tone="muted">—</T>
            <View style={{ flex: 1 }}><Input number placeholder={t('max')} accessibilityLabel={t('max')} value={max} onChangeText={setMax} onEndEditing={price} /></View>
          </View>
        </Block>
        {!hideSeller && facets?.sellers?.length > 1 && (
          <Block title={t('brand')}>
            <View>{facets.sellers.map((x: any) => <Check key={x._id} label={tx(x.storeName, locale)} checked={params.seller === x.slug} onChange={(v) => set({ seller: v ? x.slug : null })} />)}</View>
          </Block>
        )}
        <Block title={t('rating')}>
          <View>{[4, 3].map((r) => <Check key={r} label={`${r}★ ${t('andUp')}`} checked={params.rating === String(r)} onChange={(v) => set({ rating: v ? String(r) : null })} />)}</View>
        </Block>
        <View>
          <Check label={t('onSale')} checked={params.onSale === 'true'} onChange={(v) => set({ onSale: v ? 'true' : null })} />
          <Check label={t('inStock')} checked={params.inStock === 'true'} onChange={(v) => set({ inStock: v ? 'true' : null })} />
        </View>
      </View>
    </Sheet>
  );
}

export function useSortOptions() {
  const t = useTranslations('shop');
  return [
    { value: 'newest', label: t('sortNewest') },
    { value: 'price_asc', label: t('sortPriceAsc') },
    { value: 'price_desc', label: t('sortPriceDesc') },
    { value: 'rating', label: t('sortRating') },
    { value: 'best', label: t('sortBest') },
  ];
}

/** The strip under the title: filters on one side, order on the other. It stays while the list scrolls. */
export function Toolbar({ params, total, loading, onFilters, onSort }: { params: Params; total: number | null; loading?: boolean; onFilters: () => void; onSort: () => void }) {
  const t = useTranslations('shop');
  const c = useColors();
  const sort = useSortOptions().find((o) => o.value === (params.sort ?? 'newest'))?.label;
  const n = activeCount(params);
  return (
    <View style={[s.bar, { backgroundColor: c.canvas, borderColor: c.line }]}>
      <Tap onPress={onFilters} style={s.barSide} testID="filters">
        <Icon name="filter" size={18} />
        <Label>{t('filters')}{n ? ` (${n})` : ''}</Label>
      </Tap>
      <Label size={10} tone="muted" center style={{ flex: 1 }} numberOfLines={1}>{loading ? '…' : total === null ? '' : t('results', { n: total })}</Label>
      <Tap onPress={onSort} style={[s.barSide, { justifyContent: 'flex-end' }]} testID="sort">
        <Label numberOfLines={1} style={{ flexShrink: 1 }}>{params.sort ? sort : t('sort')}</Label>
        <Icon name="sort" size={17} />
      </Tap>
    </View>
  );
}
export const TOOLBAR = 48;

const s = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  size: { minWidth: 48, minHeight: 44, paddingHorizontal: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  bar: { height: TOOLBAR, flexDirection: 'row', alignItems: 'center', borderTopWidth: hair, borderBottomWidth: hair, paddingHorizontal: 20 },
  barSide: { flexDirection: 'row', alignItems: 'center', gap: 9, width: '36%', height: '100%' },
});

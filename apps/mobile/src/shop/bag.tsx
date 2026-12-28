import { money, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { post } from '@/lib/api';
import { useLocale, useTranslations } from '@/lib/i18n';
import { MAX_QTY, useBag } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { hair, Icon, Img, Price, T, Tap, type Tone } from '@/ui';

/** The bag with today's prices, stock and delivery fees, worked out by the server. */
export function usePricedBag(extra: { couponCode?: string; governorate?: string } = {}, active = true) {
  const bag = useBag();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const waiter = useRef<(() => void) | null>(null);
  const key = JSON.stringify([bag.items, extra, attempt]);
  useEffect(() => {
    if (!active) return;
    if (!bag.items.length) {
      setData(null);
      setError(null);
      waiter.current?.();
      return;
    }
    let live = true;
    setLoading(true);
    setError(null);
    // Tapping + five times asks once.
    const timer = setTimeout(() => {
      post('/cart/price', { items: bag.items, ...extra })
        .then((d) => {
          if (!live) return;
          setData(d);
          // A deleted product is in no group, so it could never be shown or removed by hand.
          const priced = new Set(d.groups.flatMap((g: any) => g.items.map((l: any) => l.variant)));
          for (const i of bag.items) if (!priced.has(i.variant)) bag.remove(i.variant);
        })
        .catch((e) => live && setError(e))
        .finally(() => {
          if (!live) return;
          setLoading(false);
          waiter.current?.();
          waiter.current = null;
        });
    }, data ? 250 : 0);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, active]);
  const reload = useCallback(
    () =>
      new Promise<void>((done) => {
        waiter.current = done;
        setAttempt((n) => n + 1);
      }),
    [],
  );
  return { data, loading, error, reload };
}

export function Stepper({ qty, onChange, max, min = 1, small }: { qty: number; onChange: (n: number) => void; max: number; min?: number; small?: boolean }) {
  const c = useColors();
  const h = small ? 38 : 54;
  const btn = (name: 'minus' | 'plus', to: number, off: boolean) => (
    <Tap haptic disabled={off} hitSlop={small ? 4 : 0} onPress={() => onChange(to)} accessibilityLabel={name === 'plus' ? '+' : '−'} style={{ width: small ? 38 : 44, height: h, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={14} color={off ? c.subtle : c.ink} />
    </Tap>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: c.line, height: h }}>
      {btn('minus', qty - 1, qty <= min)}
      <T size={14} center style={{ minWidth: 20 }} accessibilityLiveRegion="polite">{qty}</T>
      {btn('plus', qty + 1, qty >= max)}
    </View>
  );
}

export function BagLine({ l }: { l: any }) {
  const t = useTranslations('bag');
  const locale = useLocale();
  const bag = useBag();
  const router = useRouter();
  const c = useColors();
  const qty = l.issue === 'LOW_STOCK' ? Math.min(l.qty, l.stock) : l.qty; // what will be ordered
  const gone = l.issue && l.issue !== 'LOW_STOCK';
  return (
    <View style={[s.line, { borderColor: c.line }]}>
      <Tap onPress={() => router.push(`/p/${l.slug}`)}><Img src={l.image} w={92} ratio={3 / 4} style={gone ? { opacity: 0.5 } : null} /></Tap>
      <View style={{ flex: 1, justifyContent: 'space-between', gap: 10 }}>
        <View style={{ gap: 3 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <T size={14.5} style={{ flex: 1 }} numberOfLines={2}>{tx(l.title, locale)}</T>
            <Tap onPress={() => bag.remove(l.variant)} hitSlop={14} accessibilityLabel={t('removeCoupon')} testID="bag-remove"><Icon name="close" size={16} color={c.muted} /></Tap>
          </View>
          <T size={13} tone="muted">{tx(l.colorName, locale)} · {l.size}</T>
          {l.issue && <T size={12.5} tone="danger">{l.issue === 'LOW_STOCK' ? t('lowStock', { n: l.stock }) : l.issue === 'OUT_OF_STOCK' ? t('outOfStock') : t('unavailable')}</T>}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 6 }}>
          {gone ? <View /> : <Stepper small qty={l.qty} max={Math.min(MAX_QTY, l.stock)} onChange={(n) => bag.setQty(l.variant, n)} />}
          <Price price={l.price * qty} original={l.onSale ? l.original * qty : undefined} size={14.5} />
        </View>
      </View>
    </View>
  );
}

/** One line of a bill. */
export function Sum({ k, v, tone, strong }: { k: string; v: string; tone?: Tone; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}>
      <T size={strong ? 16 : 14} weight={strong ? 600 : 400} tone={tone} style={{ flexShrink: 1 }}>{k}</T>
      <T size={strong ? 16 : 14} weight={strong ? 600 : 400} tone={tone} end>{v}</T>
    </View>
  );
}
export const minus = (n: number, locale: string) => `−${money(n, locale)}`;

const s = StyleSheet.create({ line: { flexDirection: 'row', gap: 16, paddingVertical: 18, borderTopWidth: hair } });

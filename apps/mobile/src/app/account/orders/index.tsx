import { date, money, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { useAction, useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { OrderStatus } from '@/shop/status';
import { Button, Empty, ErrorText, Img, Label, ListSkeleton, Screen, T, Tap } from '@/ui';

const PAGE = 20;

export default function Orders() {
  const t = useTranslations('account');
  const tc = useTranslations('common');
  const tb = useTranslations('bag');
  const locale = useLocale();
  const c = useColors();
  const router = useRouter();
  const [older, setOlder] = useState<any[]>([]);
  const [more, setMore] = useState(false);
  const q = useLoad<any[]>(async () => {
    const first = await api<any[]>(`/orders?limit=${PAGE}`);
    setOlder([]);
    setMore(first.length === PAGE);
    return first;
  }, []);
  const next = useAction();
  const known = new Set(q.data?.map((o) => o._id));
  const list = [...(q.data ?? []), ...older.filter((o) => !known.has(o._id))];
  const showMore = () =>
    next.run(async () => {
      const page = await api<any[]>(`/orders?limit=${PAGE}&page=${Math.floor(list.length / PAGE) + 1}`);
      setMore(page.length === PAGE);
      setOlder((x) => [...x, ...page.filter((o) => !x.some((y) => y._id === o._id))]);
    });
  return (
    <Screen load={q} large={t('orders')} skeleton={<ListSkeleton image />} fallback="/account">
      {!list.length ? <Empty icon="box" action={<Button onPress={() => router.navigate('/shop')}>{tb('continue')}</Button>}>{t('noOrders')}</Empty> : list.map((o) => (
        <Tap key={o._id} scale={0.99} dim={0.7} onPress={() => router.push(`/account/orders/${o.number}`)} testID="order-row" style={{ borderTopWidth: 1, borderColor: c.ink, paddingTop: 14, paddingBottom: 26, gap: 16 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 8 }}>
            <View><Label>{o.number}</Label><T size={13} tone="muted">{date(o.createdAt, locale)}</T></View>
            <T size={15} weight={600}>{money(o.totals.total, locale)}</T>
          </View>
          {o.subOrders.map((s: any) => (
            <View key={s._id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ flexDirection: 'row' }}>
                {s.items.slice(0, 3).map((i: any, k: number) => <Img key={k} src={i.image} w={48} ratio={3 / 4} style={{ marginStart: k ? -16 : 0, borderWidth: 1.5, borderColor: c.canvas }} />)}
              </View>
              <T size={13.5} tone="muted" style={{ flex: 1 }} numberOfLines={1}>{tx(s.seller?.storeName, locale)}</T>
              <OrderStatus s={s.status} />
            </View>
          ))}
        </Tap>
      ))}
      <ErrorText error={next.error} />
      {more && <Button variant="outline" full loading={next.busy} onPress={() => void showMore()}>{tc('more')}</Button>}
    </Screen>
  );
}

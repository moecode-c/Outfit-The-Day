import { date, money, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { ReturnStatus } from '@/shop/status';
import { Empty, Img, Label, ListSkeleton, Screen, T, TextLink } from '@/ui';

export default function Returns() {
  const t = useTranslations('account');
  const tr = useTranslations('returns');
  const locale = useLocale();
  const c = useColors();
  const router = useRouter();
  const q = useLoad<any[]>(() => api('/returns'), []);
  return (
    <Screen load={q} large={t('returns')} skeleton={<ListSkeleton image />} fallback="/account">
      {q.data && !q.data.length && <Empty icon="undo">{t('noReturns')}</Empty>}
      {q.data?.map((r) => {
        const orderNo = r.subOrder?.number?.split('-').slice(0, -1).join('-');
        const items = (r.items ?? []).map((ri: any) => ({ ...r.subOrder?.items?.find((i: any) => String(i._id) === String(ri.item)), qty: ri.qty }));
        return (
          <View key={r._id} style={{ borderTopWidth: 1, borderColor: c.ink, paddingTop: 14, paddingBottom: 26, gap: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flex: 1 }}><Label>{r.number}</Label><T size={13} tone="muted">{tx(r.seller?.storeName, locale)} · {date(r.createdAt, locale)}</T></View>
              <ReturnStatus s={r.status} />
            </View>
            <T size={14}>{tr(`reasons.${r.reason}`)}</T>
            {items.map((i: any, k: number) => (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                {!!i.image && <Img src={i.image} w={48} ratio={3 / 4} />}
                <T size={14} style={{ flex: 1 }}>{tx(i.title, locale)} ×{i.qty}</T>
              </View>
            ))}
            {r.refundAmount > 0 && <T size={14} weight={600}>{tr('refund')}: {money(r.refundAmount, locale)}</T>}
            {!!orderNo && <TextLink onPress={() => router.push(`/account/orders/${orderNo}`)}>{r.subOrder.number}</TextLink>}
          </View>
        );
      })}
    </Screen>
  );
}

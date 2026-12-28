import { date, money, tx } from '@otd/shared';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { AddressText } from '@/shop/address';
import { minus, Sum } from '@/shop/bag';
import { Display, DownloadButton, hair, Label, Screen, T } from '@/ui';

/** The customer's invoice: one part per brand, since each brand ships and bills separately. */
export default function Invoice() {
  const { number } = useLocalSearchParams<{ number: string }>();
  const t = useTranslations('orders');
  const tc = useTranslations('common');
  const locale = useLocale();
  const c = useColors();
  const q = useLoad<any>(() => api(`/orders/${encodeURIComponent(number)}`), [number]);
  const o = q.data;
  return (
    <Screen load={q} title={t('invoice')} fallback="/account/orders" footer={o && <DownloadButton path={`/orders/${o.number}/invoice/pdf`} name={`otd-invoice-${o.number}`}>{tc('downloadPdf')}</DownloadButton>}>
      {o && (
        <View style={{ borderWidth: 1, borderColor: c.line, padding: 20, gap: 22, marginTop: 10 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 14, borderBottomWidth: 1, borderColor: c.ink, paddingBottom: 18 }}>
            <View><Display size={36}>OTD</Display><Label size={9.5} tone="muted">Outfit The Day</Label></View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}><Label>{t('invoice')}</Label><T size={13.5}>{o.number}</T><T size={13.5} tone="muted">{date(o.createdAt, locale)}</T></View>
          </View>
          <View style={{ gap: 8 }}><Label size={9.5} tone="muted">{t('deliverTo')}</Label><AddressText a={o.address} /></View>
          <View style={{ gap: 8 }}><Label size={9.5} tone="muted">{t('payment')}</Label><T size={14}>{[...new Set(o.subOrders.map((s: any) => t(`method.${s.paymentMethod}`)))].join(' · ')}</T></View>
          {o.subOrders.map((s: any) => (
            <View key={s._id} style={{ borderTopWidth: hair, borderColor: c.subtle, paddingTop: 18, gap: 10 }}>
              <Label>{tx(s.seller?.storeName, locale)} · {s.number}</Label>
              {s.items.map((i: any) => (
                <View key={i._id} style={{ flexDirection: 'row', gap: 12 }}>
                  <View style={{ flex: 1 }}><T size={14}>{tx(i.title, locale)}</T><T size={12.5} tone="muted">{tx(i.colorName, locale)} · {i.size} · ×{i.qty}</T></View>
                  <T size={14}>{money(i.lineTotal, locale)}</T>
                </View>
              ))}
              <Sum k={t('shipping')} v={money(s.shippingFee, locale)} tone="muted" />
              {s.couponShare > 0 && <Sum k={t('coupon')} v={minus(s.couponShare, locale)} tone="muted" />}
              <Sum k={t('total')} v={money(s.total, locale)} />
            </View>
          ))}
          <View style={{ borderTopWidth: 2, borderColor: c.ink, paddingTop: 14 }}><Sum strong k={t('total')} v={money(o.totals.total, locale)} /></View>
        </View>
      )}
    </Screen>
  );
}

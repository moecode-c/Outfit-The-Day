import { date, money } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, qs } from '@/lib/api';
import { usePages } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { ListPage, ORDER_TABS, Row } from '@/panel/kit';
import { OrderStatus, PayStatus } from '@/shop/status';
import { Card, T } from '@/ui';

export default function SellerOrders() {
  const t = useTranslations('seller');
  const to = useTranslations('orders');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const list = usePages<any>((page) => api(`/seller/orders${qs({ page, status, q })}`), [status, q]);
  return (
    <ListPage
      title={t('orders')} back={false} list={list} tab={status} onTab={setStatus} q={q} onSearch={setQ} search={`${tc('search')} #`}
      tabs={ORDER_TABS.map((s) => ({ value: s, label: s ? to(`status.${s}`) : tc('all') }))}
      row={(s) => (
        <Card onPress={() => router.push(`/seller/orders/${s._id}`)} testID="order-row">
          <Row><T weight={600}>{s.number}</T><T weight={600}>{money(s.total, locale)}</T></Row>
          <T size={13.5} tone="muted">{[s.customer?.name, s.customer?.phone].filter(Boolean).join(' · ')}</T>
          <T size={13.5} tone="muted">{date(s.createdAt, locale, true)} · ×{s.items.reduce((n: number, i: any) => n + i.qty, 0)}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><OrderStatus s={s.status} /><PayStatus s={s.paymentStatus} /></View>
        </Card>
      )}
    />
  );
}

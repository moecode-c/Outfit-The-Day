import { date, money, tx } from '@otd/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post } from '@/lib/api';
import { useAction, useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useCan } from '@/panel/admin';
import { gated } from '@/panel/gate';
import { Row } from '@/panel/kit';
import { History } from '@/panel/order-parts';
import { AddressText } from '@/shop/address';
import { minus, Sum } from '@/shop/bag';
import { OrderStatus, PayStatus, ReturnStatus } from '@/shop/status';
import { Badge, Button, Card, ErrorText, FileLink, hair, Img, Input, Label, PageTitle, ReasonSheet, Screen, Section, T, TextLink } from '@/ui';

function AdminOrder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const to = useTranslations('orders');
  const ts = useTranslations('seller');
  const locale = useLocale();
  const c = useColors();
  const router = useRouter();
  const can = useCan();
  const q = useLoad<any>(() => api(`/admin/orders/${id}`), [id]);
  const s = q.data;
  const [note, setNote] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const act = useAction();
  const cancel = useAction();
  return (
    <Screen load={q} title={s?.number} fallback="/admin/orders" large={s && <PageTitle sub={<T size={14} tone="muted">{date(s.createdAt, locale, true)} · {to(`method.${s.paymentMethod}`)}</T>}>{s.number}</PageTitle>}>
      {s && (
        <View style={{ gap: 24 }}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><OrderStatus s={s.status} /><PayStatus s={s.paymentStatus} /></View>
          {can('sellers') ? <TextLink onPress={() => router.push(`/admin/sellers/${s.seller?._id}`)}>{tx(s.seller?.storeName, locale)}</TextLink> : <Label>{tx(s.seller?.storeName, locale)}</Label>}
          <View>
            {s.items.map((i: any) => (
              <View key={i._id} style={{ flexDirection: 'row', gap: 14, paddingVertical: 14, borderTopWidth: hair, borderColor: c.line }}>
                <Img src={i.image} w={58} ratio={3 / 4} />
                <View style={{ flex: 1, gap: 2 }}><T size={14.5} numberOfLines={2}>{tx(i.title, locale)}</T><T size={13} tone="muted">{tx(i.colorName, locale)} · {i.size} · ×{i.qty} · {i.commissionRate}%</T></View>
                <T size={14}>{money(i.lineTotal, locale)}</T>
              </View>
            ))}
            <View style={{ borderTopWidth: 1, borderColor: c.ink, paddingTop: 14, gap: 9 }}>
              <Sum k={to('subtotal')} v={money(s.itemsTotal, locale)} />
              {s.couponShare > 0 && <Sum k={to('coupon')} v={minus(s.couponShare, locale)} />}
              <Sum k={to('shipping')} v={money(s.shippingFee, locale)} />
              <Sum strong k={to('total')} v={money(s.total, locale)} />
              <Sum k={t('commissionGross')} v={money(s.commissionAmount, locale)} tone="muted" />
            </View>
          </View>
          <Card>
            <Label size={9.5} tone="muted">{ts('customer')}</Label>
            <T weight={600}>{s.customer?.name}</T>
            <T size={14} tone="muted" selectable>{[s.customer?.email, s.customer?.phone].filter(Boolean).join('\n')}</T>
            <T size={13} tone="muted">{ta('codFailures', { n: s.customer?.codFailures ?? 0 })}</T>
          </Card>
          <Card><Label size={9.5} tone="muted">{to('deliverTo')}</Label><AddressText a={s.address} /></Card>
          {(s.courier || s.trackingNo) && <Card><Label size={9.5} tone="muted">{to('tracking')}</Label><T selectable>{[s.courier, s.trackingNo].filter(Boolean).join(' · ')}</T></Card>}
          {!!s.proofs?.length && (
            <Section title="InstaPay" style={{ marginTop: 4 }}>
              {s.proofs.map((p: any) => (
                <View key={p._id} style={{ marginBottom: 14 }}>
                  <FileLink path={p.file} icon="image">{p.referenceNo}</FileLink>
                  <T size={13} tone="muted">{[to.has(`pay.${p.status}`) ? to(`pay.${p.status}`) : p.status, p.reason, date(p.at, locale, true)].filter(Boolean).join(' · ')}</T>
                </View>
              ))}
            </Section>
          )}
          {!!s.returns?.length && <Section title={t('returns')} style={{ marginTop: 4 }}>{s.returns.map((r: any) => <Row key={r._id} style={{ minHeight: 40 }}><TextLink onPress={() => router.push('/admin/returns')}>{r.number}</TextLink><View style={{ flexDirection: 'row', gap: 6 }}>{r.flagged && <Badge tone="danger">{t('flagged')}</Badge>}<ReturnStatus s={r.status} /></View></Row>)}</Section>}
          <Section title={to('history')} style={{ marginTop: 4 }}>
            <History events={s.events} />
            <View style={{ gap: 14 }}>
              <Input label={t('addNote')} value={note} onChangeText={setNote} multiline />
              <ErrorText error={act.error} />
              <Button full variant="outline" disabled={!note.trim()} loading={act.busy} onPress={() => void act.run(async () => { await post(`/admin/orders/${id}/note`, { note: note.trim() }); setNote(''); await q.reload(); })}>{t('addNote')}</Button>
            </View>
          </Section>
          {!['DELIVERED', 'CANCELLED', 'RETURNED', 'RETURN_REQUESTED'].includes(s.status) && <Button full variant="outline" onPress={() => { cancel.reset(); setCancelling(true); }}>{to('cancel')}</Button>}
        </View>
      )}
      <ReasonSheet open={cancelling} title={to('cancel')} onClose={() => setCancelling(false)} busy={cancel.busy} error={cancel.error} onSubmit={(reason) => void cancel.run(async () => { await post(`/admin/orders/${id}/cancel`, { reason }); setCancelling(false); await q.reload(); })} />
    </Screen>
  );
}
export default gated(AdminOrder);

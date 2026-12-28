import { date, money, tx } from '@otd/shared';
import * as Print from 'expo-print';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post } from '@/lib/api';
import { useAction, useAttempt, useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { open } from '@/lib/links';
import { useColors } from '@/lib/theme';
import { History } from '@/panel/order-parts';
import { packingSlip } from '@/panel/packing-slip';
import { AddressText } from '@/shop/address';
import { minus, Sum } from '@/shop/bag';
import { OrderStatus, PayStatus, Progress } from '@/shop/status';
import { Button, Card, Display, ErrorText, FileLink, hair, IconButton, Img, Input, Label, PageTitle, ReasonSheet, Screen, Section, Sheet, T, Tap } from '@/ui';

const NEXT: Record<string, string> = { PENDING: 'CONFIRMED', CONFIRMED: 'PROCESSING', PROCESSING: 'SHIPPED', SHIPPED: 'DELIVERED' };

export default function SellerOrder() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('seller');
  const to = useTranslations('orders');
  const locale = useLocale();
  const c = useColors();
  const attempt = useAttempt();
  const q = useLoad<any>(() => api(`/seller/orders/${id}`), [id]);
  const s = q.data;
  const [sheet, setSheet] = useState<'' | 'cancel' | 'failed' | 'reject' | 'ship'>('');
  const act = useAction();
  const next = s && s.status !== 'AWAITING_PAYMENT' ? NEXT[s.status] : undefined;
  const label: Record<string, string> = { CONFIRMED: t('confirmOrder'), PROCESSING: t('markProcessing'), SHIPPED: t('markShipped'), DELIVERED: t('markDelivered') };
  const proof = s?.proofs?.[s.proofs.length - 1];
  const show = (x: typeof sheet) => {
    act.reset(); // the last sheet's error is not this one's
    setSheet(x);
  };
  const send = (path: string, body?: any) => act.run(async () => { await post(`/seller/orders/${id}/${path}`, body); setSheet(''); await q.reload(); });
  const print = () =>
    attempt(async () => {
      await Print.printAsync({ html: packingSlip(s, locale, { title: t('packingSlip'), deliverTo: to('deliverTo'), total: s.paymentMethod === 'COD' ? to('method.COD') : to('total') }) }).catch((e) => {
        if (!/cancel|did not complete/i.test(String(e?.message))) throw e;
      });
    });

  return (
    <Screen
      load={q}
      title={s?.number}
      fallback="/seller/orders"
      large={s && <PageTitle sub={<T size={14} tone="muted">{date(s.createdAt, locale, true)} · {to(`method.${s.paymentMethod}`)}</T>}>{s.number}</PageTitle>}
      right={s && <IconButton name="file" label={t('packingSlip')} onPress={print} testID="packing-slip" />}
      footer={next ? <Button size="lg" full loading={act.busy && !sheet} onPress={() => (next === 'SHIPPED' ? show('ship') : void send('status', { status: next }))} testID="advance">{label[next]}</Button> : undefined}
    >
      {s && (
        <View style={{ gap: 26 }}>
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}><OrderStatus s={s.status} /><PayStatus s={s.paymentStatus} /></View>
          <Progress status={s.status} />
          {!sheet && <ErrorText error={act.error} />}
          {s.status === 'AWAITING_PAYMENT' && s.paymentStatus === 'PROOF_SUBMITTED' && proof && (
            <View style={{ borderWidth: 1, borderColor: c.ink, padding: 18, gap: 16 }}>
              <Display size={25}>{t('confirmPayment')}</Display>
              <T size={14} tone="muted">{t('checkInstapay', { amount: money(s.total, locale), ref: proof.referenceNo })}</T>
              <FileLink path={proof.file} icon="image">{to('uploadProof')}</FileLink>
              <Button full loading={act.busy && !sheet} onPress={() => void send('payment/confirm')} testID="confirm-payment">{t('confirmPayment')}</Button>
              <Button full variant="outline" onPress={() => show('reject')}>{t('rejectPayment')}</Button>
            </View>
          )}
          <View>
            {s.items.map((i: any) => (
              <View key={i._id} style={{ flexDirection: 'row', gap: 14, paddingVertical: 14, borderTopWidth: hair, borderColor: c.line }}>
                <Img src={i.image} w={62} ratio={3 / 4} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T size={14.5} numberOfLines={2}>{tx(i.title, locale)}</T>
                  <T size={13} tone="muted">{tx(i.colorName, locale)} · {i.size} · ×{i.qty}</T>
                  {!!i.sku && <T size={13} tone="muted">SKU {i.sku}</T>}
                  {i.returnedQty > 0 && <T size={12.5} tone="muted">↩ {i.returnedQty}</T>}
                </View>
                <T size={14}>{money(i.lineTotal, locale)}</T>
              </View>
            ))}
            <View style={{ borderTopWidth: 1, borderColor: c.ink, paddingTop: 14, gap: 9 }}>
              <Sum k={to('subtotal')} v={money(s.itemsTotal, locale)} />
              <Sum k={to('shipping')} v={money(s.shippingFee, locale)} />
              {s.couponShare > 0 && <Sum k={`${to('coupon')} (OTD)`} v={minus(s.couponShare, locale)} tone="muted" />}
              <Sum strong k={s.paymentMethod === 'COD' ? to('method.COD') : to('total')} v={money(s.total, locale)} />
            </View>
          </View>
          <Card>
            <Label size={9.5} tone="muted">{t('customer')}</Label>
            <T weight={600}>{s.customer?.name}</T>
            {!!s.customer?.email && <T size={14} tone="muted" selectable>{s.customer.email}</T>}
            {!!s.customer?.phone && <Tap onPress={() => open(`tel:${s.customer.phone}`)} style={{ alignSelf: 'flex-start' }} hitSlop={8}><T size={14} underline>{s.customer.phone}</T></Tap>}
          </Card>
          <Card><Label size={9.5} tone="muted">{to('deliverTo')}</Label><AddressText a={s.address} /></Card>
          {(s.courier || s.trackingNo) && <Card><Label size={9.5} tone="muted">{to('tracking')}</Label><T size={14.5} selectable>{[s.courier, s.trackingNo].filter(Boolean).join(' · ')}</T></Card>}
          <Section title={to('history')} style={{ marginTop: 8 }}><History events={s.events} /></Section>
          <View style={{ gap: 10 }}>
            {s.status === 'SHIPPED' && <Button full variant="outline" onPress={() => show('failed')}>{t('failedDelivery')}</Button>}
            {['AWAITING_PAYMENT', 'PENDING', 'CONFIRMED', 'PROCESSING'].includes(s.status) && <Button full variant="outline" onPress={() => show('cancel')}>{t('cancelOrder')}</Button>}
          </View>
        </View>
      )}
      <ShipSheet open={sheet === 'ship'} onClose={() => setSheet('')} busy={act.busy} error={act.error} onSubmit={(b) => void send('status', { status: 'SHIPPED', ...b })} />
      <ReasonSheet open={sheet === 'cancel'} title={t('cancelOrder')} onClose={() => setSheet('')} busy={act.busy} error={act.error} onSubmit={(reason) => void send('cancel', { reason })} />
      <ReasonSheet open={sheet === 'failed'} title={t('failedDelivery')} onClose={() => setSheet('')} busy={act.busy} error={act.error} onSubmit={(reason) => void send('failed-delivery', { reason })} />
      <ReasonSheet open={sheet === 'reject'} title={t('rejectPayment')} onClose={() => setSheet('')} busy={act.busy} error={act.error} onSubmit={(reason) => void send('payment/reject', { reason })} />
    </Screen>
  );
}

function ShipSheet({ open: on, onClose, onSubmit, busy, error }: { open: boolean; onClose: () => void; onSubmit: (b: any) => void; busy: boolean; error: any }) {
  const t = useTranslations('seller');
  const [f, setF] = useState({ courier: '', trackingNo: '', note: '' });
  return (
    <Sheet open={on} onClose={onClose} title={t('markShipped')} footer={<Button full loading={busy} testID="ship" onPress={() => onSubmit({ courier: f.courier.trim() || undefined, trackingNo: f.trackingNo.trim() || undefined, note: f.note.trim() || undefined })}>{t('markShipped')}</Button>}>
      <View style={{ gap: 22, paddingBottom: 22 }}>
        <Input label={t('courierName')} value={f.courier} onChangeText={(courier) => setF({ ...f, courier })} placeholder="Bosta, Aramex…" />
        <Input label={t('trackingNo')} dir="ltr" autoCapitalize="characters" autoCorrect={false} value={f.trackingNo} onChangeText={(trackingNo) => setF({ ...f, trackingNo })} />
        <Input label={t('trackingNote')} value={f.note} onChangeText={(note) => setF({ ...f, note })} />
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}

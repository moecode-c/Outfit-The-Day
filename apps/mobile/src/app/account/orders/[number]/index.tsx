import { date, money, tx } from '@otd/shared';
import * as Clipboard from '@/lib/clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post } from '@/lib/api';
import { useAction, useLoad, useUploading } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { open } from '@/lib/links';
import { GUTTER, useColors } from '@/lib/theme';
import { AddressText } from '@/shop/address';
import { minus, Stepper, Sum } from '@/shop/bag';
import { OrderStatus, PayStatus, Progress, ReturnStatus } from '@/shop/status';
import { Button, Display, ErrorText, Field, FileInput, FileLink, hair, IconButton, ImagesInput, Img, Input, Label, Notice, PageTitle, ReasonSheet, Screen, Section, Select, Sheet, Stars, T, Tap, TextLink, tick, toast } from '@/ui';

export default function Order() {
  const { number, placed } = useLocalSearchParams<{ number: string; placed?: string }>();
  const t = useTranslations('orders');
  const tc = useTranslations('checkout');
  const locale = useLocale();
  const c = useColors();
  const router = useRouter();
  const o = useLoad<any>(() => api(`/orders/${encodeURIComponent(number)}`), [number]);
  const order = o.data;
  return (
    <Screen
      load={o}
      fallback="/account/orders"
      title={number}
      large={order && !placed ? <PageTitle sub={<T size={14} tone="muted">{t('placed', { date: date(order.createdAt, locale, true) })}</T>}>{order.number}</PageTitle> : undefined}
      right={order ? <IconButton name="file" label={t('invoice')} onPress={() => router.push(`/account/orders/${order.number}/invoice`)} testID="invoice" /> : undefined}
    >
      {order && (
        <View style={{ gap: 40 }}>
          {!!placed && (
            <View style={{ backgroundColor: c.ink, marginHorizontal: -GUTTER, paddingHorizontal: GUTTER, paddingVertical: 40, gap: 12 }} testID="order-placed">
              <Display size={36} tone="canvas">{tc('success')}</Display>
              <T tone="canvas" style={{ opacity: 0.75 }}>{tc('successText', { number: order.number })}</T>
            </View>
          )}
          {order.subOrders.map((s: any) => <SubOrder key={s._id} s={s} order={order} reload={o.reload} />)}
          <Section title={t('deliverTo')} style={{ marginTop: 0 }}><AddressText a={order.address} /></Section>
          <View style={{ borderTopWidth: 1, borderColor: c.ink, paddingTop: 16, gap: 10 }}>
            <Sum k={t('subtotal')} v={money(order.totals.items, locale)} />
            {order.totals.coupon > 0 && <Sum k={`${t('coupon')} · ${order.coupon?.code}`} v={minus(order.totals.coupon, locale)} />}
            <Sum k={t('shipping')} v={money(order.totals.shipping, locale)} />
            <Sum strong k={t('total')} v={money(order.totals.total, locale)} />
          </View>
        </View>
      )}
    </Screen>
  );
}

function SubOrder({ s, order, reload }: { s: any; order: any; reload: () => Promise<void> }) {
  const t = useTranslations('orders');
  const tr = useTranslations('returns');
  const locale = useLocale();
  const c = useColors();
  const router = useRouter();
  const [sheet, setSheet] = useState<'cancel' | 'return' | null>(null);
  const [review, setReview] = useState<any>(null);
  const cancel = useAction();
  const brand = tx(s.seller?.storeName, locale);
  const ret = order.returns.filter((r: any) => r.subOrder === s._id);
  const end = s.deliveredAt ? new Date(new Date(s.deliveredAt).getTime() + order.returnWindowDays * 86_400_000) : null;
  const canReturn = s.status === 'DELIVERED' && end && end > new Date() && !ret.some((r: any) => ['REQUESTED', 'APPROVED', 'RECEIVED'].includes(r.status)) && s.items.some((i: any) => i.returnable && i.qty > i.returnedQty);
  const canCancel = ['AWAITING_PAYMENT', 'PENDING', 'CONFIRMED', 'PROCESSING'].includes(s.status);
  return (
    <View style={{ borderTopWidth: 1, borderColor: c.ink, paddingTop: 16, gap: 22 }}>
      <View style={{ gap: 10 }}>
        <View>
          <Tap onPress={() => router.push(`/brands/${s.seller?.slug}`)}><Label size={12}>{brand}</Label></Tap>
          <T size={13} tone="muted">{s.number} · {t(`method.${s.paymentMethod}`)}</T>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><OrderStatus s={s.status} /><PayStatus s={s.paymentStatus} /></View>
      </View>
      <Progress status={s.status} />
      {s.status === 'AWAITING_PAYMENT' && <Instapay s={s} brand={brand} reload={reload} />}
      {(s.trackingNo || s.courier) && (
        <View style={{ gap: 4 }}>
          <Label size={9.5} tone="muted">{t('tracking')}</Label>
          <T size={14.5} selectable>{[s.courier, s.trackingNo].filter(Boolean).join(' · ')}</T>
          {!!s.shippingNote && <T size={13.5} tone="muted">{s.shippingNote}</T>}
        </View>
      )}
      <View>
        {s.items.map((i: any) => (
          <View key={i._id} style={{ flexDirection: 'row', gap: 16, paddingVertical: 14, borderTopWidth: hair, borderColor: c.line }}>
            <Img src={i.image} w={74} ratio={3 / 4} />
            <View style={{ flex: 1, gap: 3 }}>
              <T size={14.5} numberOfLines={2}>{tx(i.title, locale)}</T>
              <T size={13} tone="muted">{tx(i.colorName, locale)} · {i.size} · ×{i.qty}</T>
              {i.returnedQty > 0 && <T size={12.5} tone="muted">{tr('status.REFUNDED')}: {i.returnedQty}</T>}
              {!i.returnable && <T size={12.5} tone="muted">{tr('notReturnable')}</T>}
              {['DELIVERED', 'RETURN_REQUESTED', 'RETURNED'].includes(s.status) && <View style={{ marginTop: 6 }}>{i.reviewed ? <Label size={9.5} tone="muted">✓ {t('reviewed')}</Label> : <TextLink onPress={() => setReview(i)}>{t('review')}</TextLink>}</View>}
            </View>
            <T size={14}>{money(i.lineTotal, locale)}</T>
          </View>
        ))}
        <View style={{ borderTopWidth: hair, borderColor: c.line, paddingTop: 14, gap: 8 }}>
          <Sum k={t('shipping')} v={money(s.shippingFee, locale)} tone="muted" />
          {s.couponShare > 0 && <Sum k={t('coupon')} v={minus(s.couponShare, locale)} tone="muted" />}
          <Sum k={t('total')} v={money(s.total, locale)} />
        </View>
      </View>
      {ret.map((r: any) => <ReturnCard key={r._id} r={r} reload={reload} />)}
      {(canCancel || canReturn) && (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {canCancel && <Button variant="outline" style={{ flex: 1 }} onPress={() => setSheet('cancel')} testID="cancel-order">{t('cancel')}</Button>}
          {canReturn && <Button variant="outline" style={{ flex: 1 }} onPress={() => setSheet('return')} testID="return-items">{t('returnItems')}</Button>}
        </View>
      )}
      {end && s.status === 'DELIVERED' && <T size={13} tone="muted">{t('returnWindow', { date: date(end, locale) })}</T>}
      {!!s.seller?.email && <TextLink tone="muted" onPress={() => open(`mailto:${s.seller.email}?subject=${encodeURIComponent(s.number)}`)}>{t('sellerContact', { brand })}</TextLink>}

      <ReasonSheet open={sheet === 'cancel'} title={t('cancelReason')} onClose={() => setSheet(null)} busy={cancel.busy} error={cancel.error} onSubmit={(reason) => void cancel.run(async () => { await post(`/orders/sub/${s._id}/cancel`, { reason }); setSheet(null); await reload(); })} />
      {sheet === 'return' && <ReturnSheet s={s} onClose={() => setSheet(null)} onDone={() => { setSheet(null); void reload(); }} />}
      {review && <ReviewSheet s={s} item={review} onClose={() => setReview(null)} onDone={() => { setReview(null); void reload(); }} />}
    </View>
  );
}

function Instapay({ s, brand, reload }: { s: any; brand: string; reload: () => Promise<void> }) {
  const t = useTranslations('orders');
  const tc = useTranslations('common');
  const locale = useLocale();
  const c = useColors();
  const [file, setFile] = useState('');
  const [ref, setRef] = useState('');
  const uploading = useUploading();
  const { busy, error, run } = useAction();
  const last = s.proofs?.[s.proofs.length - 1];
  if (s.paymentStatus === 'PROOF_SUBMITTED') return <Notice>{t('proofSubmitted', { brand })}</Notice>;
  return (
    <View style={{ borderWidth: 1, borderColor: c.ink, padding: 18, gap: 18 }}>
      <Display size={25}>{t('payTitle', { amount: money(s.total, locale) })}</Display>
      {s.paymentStatus === 'REJECTED' && last && <T size={14} tone="danger">{t('proofRejected', { reason: last.reason })}</T>}
      <View style={{ gap: 8 }}>
        <T size={14} tone="muted">{t('payTo', { amount: money(s.total, locale) })}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.wash, paddingStart: 14, minHeight: 52, gap: 10 }}>
          <T size={16} weight={600} style={{ flex: 1 }} selectable numberOfLines={1}>{s.instapayHandle}</T>
          <Tap onPress={() => { void Clipboard.copy(s.instapayHandle).then((ok) => ok && toast(tc('copied'))); tick(); }} style={{ paddingHorizontal: 16, minHeight: 52, justifyContent: 'center' }}><Label underline>{tc('copy')}</Label></Tap>
        </View>
      </View>
      {s.proofDeadline && <T size={13} tone="muted">{t('payDeadline', { date: date(s.proofDeadline, locale, true) })}</T>}
      <Field label={t('uploadProof')}><FileInput images value={file} onChange={setFile} /></Field>
      <Input label={t('referenceNo')} dir="ltr" value={ref} onChangeText={setRef} autoCapitalize="characters" autoCorrect={false} testID="proof-ref" />
      <ErrorText error={error} />
      <Button full loading={busy} disabled={!file || uploading || ref.trim().length < 4} onPress={() => void run(async () => { await post(`/orders/sub/${s._id}/proof`, { file, referenceNo: ref.trim() }); await reload(); })} testID="submit-proof">{t('submitProof')}</Button>
    </View>
  );
}

function ReturnCard({ r, reload }: { r: any; reload: () => Promise<void> }) {
  const tr = useTranslations('returns');
  const ta = useTranslations('app');
  const locale = useLocale();
  const c = useColors();
  const [asking, setAsking] = useState(false);
  const d = useAction();
  return (
    <View style={{ backgroundColor: c.wash, padding: 18, gap: 9 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}><Label style={{ flexShrink: 1 }}>{r.number}</Label><ReturnStatus s={r.status} /></View>
      <T size={14}>{tr(`reasons.${r.reason}`)}</T>
      <T size={13.5} tone="muted">{r.returnShippingPaidBy === 'SELLER' ? tr('shippingSeller') : tr('shippingCustomer')}</T>
      {!!r.rejectReason && <T size={14}>{ta('rejectedBecause', { reason: r.rejectReason })}</T>}
      {r.refundAmount > 0 && <T size={14} weight={600}>{tr('refund')}: {money(r.refundAmount, locale)}</T>}
      {!!r.refundProof && <FileLink path={r.refundProof}>{tr('proof')}</FileLink>}
      {!!r.adminNote && <T size={14}>OTD: {r.adminNote}</T>}
      {r.disputed ? <Label>{tr('disputed')}</Label> : ['REJECTED', 'REFUNDED'].includes(r.status) && <TextLink onPress={() => setAsking(true)}>{tr('dispute')}</TextLink>}
      <ReasonSheet open={asking} title={tr('disputeReason')} onClose={() => setAsking(false)} busy={d.busy} error={d.error} onSubmit={(reason) => void d.run(async () => { await post(`/returns/${r._id}/dispute`, { reason }); setAsking(false); await reload(); })} />
    </View>
  );
}

const REASONS = ['SIZE', 'CHANGED_MIND', 'FAULTY', 'WRONG_ITEM', 'OTHER'];

function ReturnSheet({ s, onClose, onDone }: { s: any; onClose: () => void; onDone: () => void }) {
  const tr = useTranslations('returns');
  const locale = useLocale();
  const c = useColors();
  const eligible = s.items.filter((i: any) => i.returnable && i.qty > i.returnedQty);
  // One piece, one of it: there is nothing to choose.
  const [qty, setQty] = useState<Record<string, number>>(eligible.length === 1 ? { [eligible[0]._id]: 1 } : {});
  const [reason, setReason] = useState('SIZE');
  const [details, setDetails] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const { busy, error, run } = useAction();
  const uploading = useUploading();
  const items = Object.entries(qty).filter(([, q]) => q > 0).map(([item, q]) => ({ item, qty: q }));
  return (
    <Sheet open onClose={onClose} title={tr('title')} tall footer={<Button full loading={busy} disabled={uploading || !items.length} onPress={() => void run(async () => { await post('/returns', { subOrder: s._id, items, reason, details, photos }); onDone(); })} testID="submit-return">{tr('submit')}</Button>}>
      <View style={{ gap: 24, paddingBottom: 28 }}>
        <View>
          {eligible.map((i: any) => (
            <View key={i._id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: hair, borderColor: c.line }}>
              <Img src={i.image} w={50} ratio={3 / 4} />
              <View style={{ flex: 1 }}><T size={14} numberOfLines={2}>{tx(i.title, locale)}</T><T size={13} tone="muted">{i.size}</T></View>
              <Stepper small min={0} qty={qty[i._id] ?? 0} max={i.qty - i.returnedQty} onChange={(n) => setQty({ ...qty, [i._id]: n })} />
            </View>
          ))}
        </View>
        <Select label={tr('reason')} value={reason} onChange={setReason} options={REASONS.map((r) => ({ value: r, label: tr(`reasons.${r}`) }))} />
        <T size={13} tone="muted">{['FAULTY', 'WRONG_ITEM'].includes(reason) ? tr('shippingSeller') : tr('shippingCustomer')} {tr('rule')}</T>
        <Input label={tr('details')} value={details} onChangeText={setDetails} multiline />
        <Field label={tr('photos')}><ImagesInput value={photos} onChange={setPhotos} max={6} visibility="private" /></Field>
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}

function ReviewSheet({ s, item, onClose, onDone }: { s: any; item: any; onClose: () => void; onDone: () => void }) {
  const t = useTranslations('orders');
  const tc = useTranslations('common');
  const locale = useLocale();
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const { busy, error, run } = useAction();
  return (
    <Sheet open onClose={onClose} title={t('review')} footer={<Button full loading={busy} onPress={() => void run(async () => { await post('/reviews', { subOrder: s._id, item: item._id, rating, text }); onDone(); })}>{tc('submit')}</Button>}>
      <View style={{ gap: 22, paddingBottom: 22 }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}><Img src={item.image} w={50} ratio={3 / 4} /><T style={{ flex: 1 }}>{tx(item.title, locale)}</T></View>
        <Stars value={rating} size={34} onChange={setRating} />
        <Input label={t('yourReview')} value={text} onChangeText={setText} multiline />
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}

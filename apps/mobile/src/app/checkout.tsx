import { money, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FadeIn } from 'react-native-reanimated';
import { api, ApiError, post } from '@/lib/api';
import { useAction, useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useAuth, useBag } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { AddressSheet, AddressText } from '@/shop/address';
import { useGuard } from '@/shop/auth';
import { minus, Sum, usePricedBag } from '@/shop/bag';
import { useConfig } from '@/shop/data';
import { Appear, Button, Display, Empty, ErrorText, Failed, hair, Icon, Img, Label, ListSkeleton, Radio, Screen, Spinner, success, T, Tap, TextLink } from '@/ui';

type Step = 0 | 1 | 2;

/** One decision per page: where to, how to pay, and a last look before ordering. */
export default function Checkout() {
  const t = useTranslations('checkout');
  const tb = useTranslations('bag');
  const ta = useTranslations('app');
  const locale = useLocale();
  const c = useColors();
  const router = useRouter();
  const bag = useBag();
  const { me } = useAuth();
  const { state } = useGuard('/checkout');
  const config = useConfig();
  const addresses = useLoad<any[]>(() => (me ? api('/account/addresses') : Promise.resolve([])), [me?.id]);
  const [step, setStep] = useState<Step>(0);
  const [addressId, setAddressId] = useState('');
  const [adding, setAdding] = useState(false);
  const [method, setMethod] = useState<'COD' | 'INSTAPAY'>('COD');
  const address = addresses.data?.find((a) => a._id === addressId);
  const p = usePricedBag({ couponCode: bag.coupon, governorate: address?.governorate?._id }, state === 'ok');
  const { data, loading, error: priceError } = p;
  const { busy, error, run, reset } = useAction();
  const [placed, setPlaced] = useState(false);

  useEffect(() => {
    if (!addresses.data?.length || address) return;
    setAddressId((addresses.data.find((a) => a.isDefault) ?? addresses.data[0])._id);
  }, [addresses.data, address]);

  if (state !== 'ok' || placed) return <Screen title={t('title')}><Spinner /></Screen>;
  if (bag.ready && !bag.items.length) return <Screen title={t('title')} fallback="/bag"><Empty icon="bag" action={<Button onPress={() => router.navigate('/shop')}>{tb('continue')}</Button>}>{tb('empty')}</Empty></Screen>;

  const blocked = !data || data.issues.some((i: string) => i !== 'LOW_STOCK');
  const place = () =>
    run(async () => {
      try {
        // "Only 2 left, quantity adjusted at checkout": order what the summary shows.
        const stock = new Map<string, number>(data.groups.flatMap((g: any) => g.items.map((l: any) => [l.variant, l.stock])));
        const items = bag.items.map((i) => ({ ...i, qty: Math.min(i.qty, stock.get(i.variant) ?? i.qty) }));
        const r = await post<{ number: string }>('/orders', { items, addressId, paymentMethod: method, couponCode: data?.coupon?.code });
        success();
        setPlaced(true);
        bag.clear();
        if (router.canDismiss()) router.dismissAll();
        router.push(`/account/orders/${r.number}?placed=1`);
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 409) throw e;
        void p.reload(); // show what changed
        throw e.data?.cart ? new Error(t('changed')) : e;
      }
    });
  const go = (s: Step) => {
    reset();
    setStep(s);
  };
  const steps = [t('address'), t('payment'), t('review')];
  const total = data ? money(data.totals.total, locale) : '…';

  return (
    <Screen
      title={t('title')}
      fallback="/bag"
      footer={
        <View style={{ gap: 12 }}>
          {step === 2 && <ErrorText error={error ?? priceError ?? data?.couponError} />}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <View style={{ minWidth: 96 }}>
              <Label size={9.5} tone="muted">{tb('total')}</Label>
              <T size={18} weight={600} numberOfLines={1} testID="checkout-total">{total}</T>
            </View>
            {step < 2 ? (
              <Button size="lg" style={{ flex: 1 }} disabled={!address} onPress={() => go((step + 1) as Step)} testID="continue">{ta('continue')}</Button>
            ) : (
              <Button size="lg" style={{ flex: 1 }} loading={busy || (loading && !!data)} disabled={!address || !!priceError || blocked} onPress={() => void place()} testID="place-order">{t('placeOrder')}</Button>
            )}
          </View>
        </View>
      }
    >
      <View style={{ flexDirection: 'row', gap: 4, marginBottom: 30, marginTop: 6 }}>
        {steps.map((x, i) => (
          <Tap key={x} style={{ flex: 1, gap: 9 }} disabled={i > step} onPress={() => go(i as Step)} hitSlop={8} accessibilityLabel={`${ta('step', { n: i + 1, total: 3 })}, ${x}`} accessibilityState={{ selected: i === step }}>
            <View style={{ height: 2, backgroundColor: i <= step ? c.ink : c.line }} />
            <Label size={9} tone={i === step ? 'ink' : 'muted'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ letterSpacing: 0.8 }}>{x}</Label>
          </Tap>
        ))}
      </View>

      <Appear key={step} entering={FadeIn.duration(260)} style={{ gap: 24 }}>
        <Display size={34}>{steps[step]}</Display>
        {step === 0 && (
          !addresses.data ? (addresses.error ? <Failed error={addresses.error} onRetry={addresses.retry} /> : <ListSkeleton rows={2} />) : (
            <View style={{ gap: 10 }}>
              {addresses.data.map((a) => <Radio key={a._id} checked={a._id === addressId} onChange={() => setAddressId(a._id)} label={<AddressText a={a} />} />)}
              <Tap onPress={() => setAdding(true)} style={[s.add, { borderColor: c.subtle }]} testID="add-address"><Icon name="plus" size={18} /><Label>{t('addAddress')}</Label></Tap>
            </View>
          )
        )}
        {step === 1 && (
          <View style={{ gap: 10 }}>
            <Radio checked={method === 'COD'} onChange={() => setMethod('COD')} label={t('cod')} desc={t('codText')} right={<Icon name="cash" />} />
            <Radio checked={method === 'INSTAPAY'} onChange={() => setMethod('INSTAPAY')} label={t('instapay')} desc={t('instapayText', { hours: config?.instapayProofHours ?? 24 })} right={<Icon name="phone" />} />
          </View>
        )}
        {step === 2 && (
          <View style={{ gap: 30 }}>
            <View style={{ borderTopWidth: hair, borderColor: c.line }}>
              <Chosen label={t('address')} onChange={() => go(0)}><AddressText a={address} /></Chosen>
              <Chosen label={t('payment')} onChange={() => go(1)}><T size={14.5} weight={600}>{method === 'COD' ? t('cod') : t('instapay')}</T></Chosen>
            </View>
            {!data ? (priceError ? <Failed error={priceError} onRetry={() => void p.reload()} /> : <ListSkeleton image rows={2} />) : (
              <>
                {data.groups.map((g: any) => (
                  <View key={g.seller._id} style={{ borderTopWidth: 1, borderColor: c.ink, paddingTop: 14, gap: 14 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                      <Label style={{ flexShrink: 1 }}>{tx(g.seller.storeName, locale)}</Label>
                      {data.shippingKnown && <T size={12.5} tone="muted">{t('eta', { n: g.etaDays })}</T>}
                    </View>
                    {g.items.map((l: any) => (
                      <View key={l.variant} style={{ flexDirection: 'row', gap: 14 }}>
                        <Img src={l.image} w={62} ratio={3 / 4} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <T size={14} numberOfLines={2}>{tx(l.title, locale)}</T>
                          <T size={13} tone="muted">{tx(l.colorName, locale)} · {l.size} · ×{l.issue === 'LOW_STOCK' ? Math.min(l.qty, l.stock) : l.qty}</T>
                          {l.issue && <T size={12.5} tone="danger">{l.issue === 'LOW_STOCK' ? tb('lowStock', { n: l.stock }) : l.issue === 'OUT_OF_STOCK' ? tb('outOfStock') : tb('unavailable')}</T>}
                        </View>
                        <T size={14}>{money(l.lineTotal, locale)}</T>
                      </View>
                    ))}
                    <Sum k={tb('shipping')} v={data.shippingKnown ? (g.shippingFee ? money(g.shippingFee, locale) : tb('free')) : '—'} tone="muted" />
                  </View>
                ))}
                <View style={{ borderTopWidth: 1, borderColor: c.ink, paddingTop: 16, gap: 10 }}>
                  <Sum k={tb('subtotal')} v={money(data.totals.items, locale)} />
                  {data.totals.coupon > 0 && <Sum k={`${tb('coupon')} · ${data.coupon?.code}`} v={minus(data.totals.coupon, locale)} />}
                  <Sum k={tb('shipping')} v={data.shippingKnown ? money(data.totals.shipping, locale) : '—'} />
                  <Sum strong k={tb('total')} v={total} />
                </View>
              </>
            )}
            <TextLink tone="muted" onPress={() => router.navigate('/bag')}>{tb('viewBag')}</TextLink>
          </View>
        )}
      </Appear>
      <AddressSheet open={adding} onClose={() => setAdding(false)} onSaved={(a) => { setAdding(false); void addresses.reload().then(() => setAddressId(a._id)); }} />
    </Screen>
  );
}

function Chosen({ label, onChange, children }: { label: string; onChange: () => void; children: React.ReactNode }) {
  const c = useColors();
  const t = useTranslations('app');
  return (
    <View style={{ flexDirection: 'row', gap: 16, paddingVertical: 16, borderBottomWidth: hair, borderColor: c.line }}>
      <View style={{ flex: 1, gap: 8 }}><Label size={9.5} tone="muted">{label}</Label>{children}</View>
      <TextLink onPress={onChange}>{t('change')}</TextLink>
    </View>
  );
}

const s = StyleSheet.create({ add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 58, borderWidth: 1, borderStyle: 'dashed' } });

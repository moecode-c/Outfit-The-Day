import { money, tx } from '@otd/shared';
import { useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useBag } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { BagLine, minus, Sum, usePricedBag } from '@/shop/bag';
import { Button, Empty, ErrorText, Failed, Input, Label, ListSkeleton, PageTitle, Screen, T, TextLink } from '@/ui';

export default function Bag() {
  const t = useTranslations('bag');
  const tf = useTranslations('footer');
  const locale = useLocale();
  const c = useColors();
  const bag = useBag();
  const router = useRouter();
  const focused = useIsFocused();
  const [code, setCode] = useState('');
  const p = usePricedBag({ couponCode: bag.coupon }, focused);
  const { data, loading, error } = p;
  const [pulling, setPulling] = useState(false);
  const refresh = async () => {
    setPulling(true);
    await p.reload();
    setPulling(false);
  };
  const large = <PageTitle sub={bag.count > 0 ? <T tone="muted" size={14}>{t('items', { n: bag.count })}</T> : undefined}>{t('title')}</PageTitle>;

  if (bag.ready && !bag.items.length)
    return (
      <Screen back={false} title={t('title')} large={large}>
        <Empty icon="bag" action={<Button onPress={() => router.navigate('/shop')}>{t('continue')}</Button>}>{t('empty')}</Empty>
      </Screen>
    );
  const blocked = loading || !!error || !data || data.issues.some((i: string) => i !== 'LOW_STOCK');
  return (
    <Screen
      back={false}
      title={t('title')}
      large={large}
      load={data ? { data, error, loading, refreshing: pulling, refresh: () => void refresh(), retry: () => void p.reload() } : undefined}
      footer={
        data && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <View style={{ minWidth: 96 }}>
              <Label size={9.5} tone="muted">{t('total')}</Label>
              <T size={18} weight={600} numberOfLines={1} testID="bag-total">{money(data.totals.items - data.totals.coupon, locale)}</T>
            </View>
            <Button size="lg" style={{ flex: 1 }} disabled={blocked && !loading} loading={loading} onPress={() => router.push('/checkout')} testID="checkout">{t('checkout')}</Button>
          </View>
        )
      }
    >
      {!data ? (error ? <Failed error={error} onRetry={() => void p.reload()} /> : <ListSkeleton image rows={3} />) : (
        <View style={{ gap: 34 }}>
          {data.groups.map((g: any) => (
            <View key={g.seller._id}>
              <View style={{ borderTopWidth: 1, borderColor: c.ink, paddingVertical: 14 }}><Label>{t('fromBrand', { brand: tx(g.seller.storeName, locale) })}</Label></View>
              {g.items.map((l: any) => <BagLine key={l.variant} l={l} />)}
            </View>
          ))}
          <View style={{ borderWidth: 1, borderColor: c.line, padding: 18, gap: 14 }}>
            {data.coupon || (bag.coupon && data.couponError) ? (
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 8 }}>
                  <Label>{t('coupon')} · {data.coupon?.code ?? bag.coupon}</Label>
                  <TextLink tone="muted" onPress={() => { bag.setCoupon(undefined); setCode(''); }}>{t('removeCoupon')}</TextLink>
                </View>
                <ErrorText error={data.couponError} />
              </View>
            ) : (
              <Input
                placeholder={t('couponCode')} accessibilityLabel={t('couponCode')} value={code} onChangeText={setCode} autoCapitalize="characters" autoCorrect={false} testID="coupon"
                onSubmitEditing={() => code.trim() && bag.setCoupon(code.trim().toUpperCase())}
                right={<TextLink tone={code.trim() ? 'ink' : 'subtle'} onPress={() => code.trim() && bag.setCoupon(code.trim().toUpperCase())}>{t('applyCoupon')}</TextLink>}
              />
            )}
            <View style={{ gap: 10, paddingTop: 6 }}>
              <Sum k={t('subtotal')} v={money(data.totals.items, locale)} />
              {data.totals.savings > 0 && <Sum k={t('savings')} v={minus(data.totals.savings, locale)} tone="muted" />}
              {data.totals.coupon > 0 && <Sum k={t('coupon')} v={minus(data.totals.coupon, locale)} />}
              <Sum k={t('shipping')} v={t('shippingAtCheckout')} tone="muted" />
            </View>
          </View>
          <View style={{ gap: 8 }}>
            {!!error && <ErrorText error={error} />}
            <T size={13} tone="muted" center>{t('shipsSeparately')}</T>
            <Label size={9.5} tone="muted" center>{tf('payments')}</Label>
          </View>
        </View>
      )}
    </Screen>
  );
}

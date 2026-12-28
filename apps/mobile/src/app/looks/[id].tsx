import { sortSizes, tx } from '@otd/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useBag } from '@/lib/store';
import { GUTTER, useColors } from '@/lib/theme';
import { Swatch } from '@/shop/filters';
import { BrandLink } from '@/shop/product-view';
import { BagButton } from '@/shop/search-button';
import { Button, Display, hair, Header, HEADER, IconButton, Img, Label, Price, Refresh, Screen, success, T, Tap, toast, useBack } from '@/ui';

export default function Look() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const locale = useLocale();
  const t = useTranslations('app');
  const tc = useTranslations('common');
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const back = useBack('/looks');
  const q = useLoad<any>(() => api(`/looks/${encodeURIComponent(id)}`), [id], { focus: false });
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const drift = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(0, y.value) * 0.25 }] }));
  const l = q.data;
  if (!l) return <Screen load={q} fallback="/looks" />;
  const h = width * 1.25;
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} refreshControl={<Refresh refreshing={q.refreshing} onRefresh={() => void q.refresh()} />}>
        <View style={{ height: h, overflow: 'hidden' }}><Animated.View style={drift}><Img src={l.cover} w={width} style={{ height: h }} priority="high" /></Animated.View></View>
        <View style={{ paddingHorizontal: GUTTER, paddingTop: 26, gap: 8, backgroundColor: c.canvas }}>
          <BrandLink seller={l.seller} />
          <Display italic size={40}>{tx(l.title, locale)}</Display>
          {!!tx(l.description, locale) && <T tone="muted" style={{ marginTop: 6 }}>{tx(l.description, locale)}</T>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 8, marginTop: 28, paddingBottom: 14, borderBottomWidth: 1, borderColor: c.ink }}>
            <Label>{t('viewLook')}</Label>
            <Label tone="muted">{t('pieces', { n: l.products.length })}</Label>
          </View>
          {l.products.map((p: any) => <Piece key={p._id} p={p} />)}
        </View>
      </Animated.ScrollView>
      <Header y={y} over={h - insets.top - HEADER} title={tx(l.title, locale)} left={<View style={{ backgroundColor: c.glass, borderRadius: 22 }}><IconButton name="back" label={tc('back')} onPress={back} testID="back" /></View>} right={<BagButton chip />} />
    </View>
  );
}

/** One piece of the outfit: choose its colour and size, and put it in the bag. */
function Piece({ p }: { p: any }) {
  const t = useTranslations('product');
  const locale = useLocale();
  const c = useColors();
  const bag = useBag();
  const router = useRouter();
  const [colorId, setColorId] = useState(p.colors[0]?._id);
  const [variantId, setVariantId] = useState<string | null>(null);
  const color = p.colors.find((x: any) => x._id === colorId);
  const variants = p.variants.filter((v: any) => v.color === colorId).sort((a: any, b: any) => sortSizes(a.size, b.size));
  const v = variants.find((x: any) => x._id === variantId) ?? (variants.length === 1 ? variants[0] : null);
  const shown = v ?? variants[0];
  const out = variants.every((x: any) => x.stock <= 0);
  return (
    <View style={{ flexDirection: 'row', gap: 16, paddingVertical: 20, borderBottomWidth: hair, borderColor: c.line }}>
      <Tap onPress={() => router.push(`/p/${p.slug}`)}><Img src={color?.images?.[0]} w={112} ratio={3 / 4} /></Tap>
      <View style={{ flex: 1, gap: 12 }}>
        <Tap onPress={() => router.push(`/p/${p.slug}`)} style={{ gap: 3 }}>
          <T size={14.5} numberOfLines={2}>{tx(p.title, locale)}</T>
          {shown && <Price price={shown.price} original={shown.onSale ? shown.original : undefined} size={14} />}
        </Tap>
        {p.colors.length > 1 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
            {p.colors.map((x: any) => <Tap key={x._id} haptic hitSlop={4} onPress={() => { setColorId(x._id); setVariantId(null); }} accessibilityLabel={tx(x.name, locale)} accessibilityState={{ selected: x._id === colorId }}><Swatch hex={x.hex} size={28} on={x._id === colorId} /></Tap>)}
          </View>
        )}
        {variants.length > 1 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {variants.map((x: any) => {
              const on = x._id === variantId;
              return (
                <Tap key={x._id} haptic disabled={x.stock <= 0} onPress={() => setVariantId(x._id)} accessibilityState={{ selected: on, disabled: x.stock <= 0 }} style={{ minWidth: 42, minHeight: 38, paddingHorizontal: 8, borderWidth: 1, borderColor: on ? c.ink : c.line, backgroundColor: on ? c.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  <T size={12.5} tone={on ? 'canvas' : x.stock <= 0 ? 'subtle' : 'ink'} strike={x.stock <= 0}>{x.size}</T>
                </Tap>
              );
            })}
          </View>
        )}
        <Button size="sm" full disabled={!v || v.stock <= 0} onPress={() => { bag.add({ product: p._id, variant: v._id, qty: 1 }); success(); toast(t('added')); }}>
          {out ? t('soldOut') : v ? t('addToBag') : t('selectSize')}
        </Button>
      </View>
    </View>
  );
}

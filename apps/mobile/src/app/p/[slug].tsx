import { date, money, tx } from '@otd/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { ScrollView, Share, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { WEB_URL } from '@/lib/config';
import { useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useBag } from '@/lib/store';
import { GUTTER, useColors } from '@/lib/theme';
import { Stepper } from '@/shop/bag';
import { useConfig } from '@/shop/data';
import { Swatch } from '@/shop/filters';
import { Heart, ProductCard, ProductGrid } from '@/shop/product-card';
import { Accordion, BrandLink, Gallery, SizeGrid, SizeGuideSheet, useSelection } from '@/shop/product-view';
import { BagButton } from '@/shop/search-button';
import { Appear, Badge, Button, Display, hair, Header, HEADER, IconButton, Img, Label, Notice, Price, Refresh, Screen, Sheet, Skeleton, Stars, success, T, Tap, TextLink, useBack } from '@/ui';

export default function ProductPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { width } = useWindowDimensions();
  const q = useLoad<any>(() => api(`/products/${encodeURIComponent(slug)}`), [slug], { focus: false });
  if (!q.data)
    return (
      <Screen
        load={q}
        skeleton={
          <View style={{ marginHorizontal: -GUTTER, marginTop: -60, gap: 16 }}>
            <Skeleton style={{ width, height: width * 1.25 }} />
            <Skeleton style={{ height: 12, width: 110, marginStart: GUTTER }} />
            <Skeleton style={{ height: 30, width: 240, marginStart: GUTTER }} />
          </View>
        }
      />
    );
  return <Product key={q.data._id} p={q.data} refreshing={q.refreshing} refresh={q.refresh} />;
}

function Product({ p, refreshing, refresh }: { p: any; refreshing: boolean; refresh: () => void }) {
  const t = useTranslations('product');
  const tc = useTranslations('common');
  const ts = useTranslations('seller.productStatus');
  const locale = useLocale();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const back = useBack();
  const bag = useBag();
  const config = useConfig();
  const s = useSelection(p);
  const [guide, setGuide] = useState(false);
  const [need, setNeed] = useState(false);
  const [added, setAdded] = useState<any>(null);
  const [barH, setBarH] = useState(90);
  const scroll = useRef<any>(null);
  const reviewsAt = useRef(0);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const h = Math.round(width * 1.27);
  const brand = tx(p.seller?.storeName, locale);
  const look = p.looks?.[0];
  const mates = look?.products?.filter((x: any) => x && x._id !== p._id) ?? [];

  const put = (v: any) => {
    bag.add({ product: p._id, variant: v._id, qty: s.qty });
    success();
    setNeed(false);
    setAdded(v);
  };
  /** No size yet: ask for it right where the thumb is. */
  const add = () => (s.variant ? put(s.variant) : setNeed(true));

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <Animated.ScrollView ref={scroll} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: barH + 30 }} refreshControl={<Refresh refreshing={refreshing} onRefresh={refresh} />} testID="product-scroll">
        <Gallery key={s.color?._id} images={s.color?.images ?? []} y={y} height={h} />
        <View style={{ backgroundColor: c.canvas, paddingHorizontal: GUTTER, paddingTop: 22, gap: 28 }}>
          {p.status !== 'LIVE' && <Notice>{t('preview', { status: ts.has(p.status) ? ts(p.status) : p.status })}</Notice>}
          <View style={{ gap: 8 }}>
            <BrandLink seller={p.seller} />
            <Display size={31} accessibilityRole="header">{tx(p.title, locale)}</Display>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 2 }}>
              {s.shown && <Price price={s.shown.price} original={s.shown.onSale ? s.shown.original : undefined} size={18} />}
              {s.pct > 0 && <Badge tone="solid">{t('save', { pct: s.pct })}</Badge>}
            </View>
            {p.ratingCount > 0 && (
              <Tap onPress={() => scroll.current?.scrollTo({ y: reviewsAt.current - insets.top - HEADER, animated: true })} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }} hitSlop={8}>
                <Stars value={p.rating} /><T size={13} tone="muted">{p.rating} ({p.ratingCount})</T>
              </Tap>
            )}
          </View>

          <View style={{ gap: 10 }}>
            <Label>{t('colour')} <Label tone="muted">· {tx(s.color?.name, locale)}</Label></Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginStart: -4 }}>
              {p.colors.map((x: any) => (
                <Tap key={x._id} haptic onPress={() => s.setColor(x._id)} accessibilityLabel={tx(x.name, locale)} accessibilityState={{ selected: x._id === s.color._id }}>
                  <Swatch hex={x.hex} size={42} on={x._id === s.color._id} />
                </Tap>
              ))}
            </View>
          </View>

          {!s.single && (
            <View style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 8 }}>
                <Label>{t('size')}</Label>
                {p.sizeGuide && <TextLink tone="muted" onPress={() => setGuide(true)}>{t('sizeGuide')}</TextLink>}
              </View>
              <SizeGrid variants={s.variants} size={s.size} onPick={s.setSize} />
              {s.variant?.stock > 0 && s.variant.stock <= 3 && <T size={13} tone="muted">{t('lowStock', { n: s.variant.stock })}</T>}
            </View>
          )}

          <View style={{ borderTopWidth: hair, borderColor: c.line }}>
            <Accordion title={t('description')} open><T tone="muted">{tx(p.description, locale)}</T></Accordion>
            {(!!tx(p.material, locale) || !!tx(p.care, locale) || p.specs?.length > 0) && (
              <Accordion title={t('details')}>
                <View style={{ gap: 9 }}>
                  {!!tx(p.material, locale) && <Fact k={t('material')} v={tx(p.material, locale)} />}
                  {!!tx(p.care, locale) && <Fact k={t('care')} v={tx(p.care, locale)} />}
                  {(p.specs ?? []).map((x: any, i: number) => <Fact key={i} k={tx(x.label, locale)} v={tx(x.value, locale)} />)}
                </View>
              </Accordion>
            )}
            <Accordion title={t('shipping')}>
              <View style={{ gap: 10 }}>
                <T size={14.5} tone="muted">{t('shippingText', { brand, days: config?.returnWindowDays ?? 14 })}</T>
                {!!tx(p.seller?.returnPolicy, locale) && <T size={14.5} tone="muted">{tx(p.seller.returnPolicy, locale)}</T>}
              </View>
            </Accordion>
          </View>
        </View>

        {look && (
          <View style={{ marginTop: 56, paddingVertical: 44, backgroundColor: c.wash }}>
            <Display italic size={36} style={{ paddingHorizontal: GUTTER, marginBottom: 22 }}>{t('completeLook')}</Display>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 10 }}>
              <Tap onPress={() => router.push(`/looks/${look._id}`)} style={{ width: width * 0.6 }}>
                <Img src={look.cover} w={width * 0.6} ratio={4 / 5} />
                <Display size={20} style={{ marginTop: 10 }}>{tx(look.title, locale)}</Display>
              </Tap>
              {mates.map((x: any) => <ProductCard key={x._id} p={x} w={Math.round(width * 0.42)} />)}
            </ScrollView>
          </View>
        )}

        <View style={{ paddingHorizontal: GUTTER, paddingTop: 56 }} onLayout={(e) => { reviewsAt.current = e.nativeEvent.layout.y + 40; }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingBottom: 18, borderBottomWidth: 1, borderColor: c.ink }}>
            <Display size={32}>{t('reviews')}</Display>
            {p.ratingCount > 0 && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Display size={32}>{p.rating}</Display><View><Stars value={p.rating} /><T size={12} tone="muted">{p.ratingCount}</T></View></View>}
          </View>
          {p.reviews?.length ? p.reviews.map((r: any) => (
            <View key={r._id} style={{ paddingVertical: 20, gap: 9, borderBottomWidth: hair, borderColor: c.line }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 8 }}><Stars value={r.rating} /><T size={12.5} tone="muted">{date(r.createdAt, locale)}</T></View>
              {!!r.text && <T>{r.text}</T>}
              <Label size={9.5} tone="muted">{r.user?.name?.split(' ')[0]}</Label>
            </View>
          )) : <T tone="muted" style={{ paddingVertical: 24 }}>{t('noReviews')}</T>}
        </View>

        {p.related?.length > 0 && (
          <View style={{ paddingTop: 56 }}>
            <Display size={32} style={{ paddingHorizontal: GUTTER, marginBottom: 20 }}>{t('related')}</Display>
            <ProductGrid items={p.related.slice(0, 4)} />
          </View>
        )}
      </Animated.ScrollView>

      <Header
        y={y}
        over={h - insets.top - HEADER}
        title={tx(p.title, locale)}
        left={<View style={{ backgroundColor: c.glass, borderRadius: 22 }}><IconButton name="back" label={tc('back')} onPress={back} testID="back" /></View>}
        right={
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ backgroundColor: c.glass, borderRadius: 22 }}><IconButton name="share" size={20} label={tc('copy')} onPress={() => void Share.share({ message: `${tx(p.title, locale)} — ${brand}\n${WEB_URL}/${locale}/p/${p.slug}` }).catch(() => {})} /></View>
            <BagButton chip />
          </View>
        }
      />

      <Appear entering={FadeInDown.duration(320)} onLayout={(e) => setBarH(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.canvas, borderTopWidth: hair, borderColor: c.line, paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: insets.bottom + 12, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
        <View style={{ borderWidth: 1, borderColor: c.line, height: 54, width: 54, alignItems: 'center', justifyContent: 'center' }}><Heart productId={p._id} chip /></View>
        <Button size="lg" style={{ flex: 1 }} onPress={add} disabled={s.soldOut} testID="add-to-bag">
          {s.soldOut ? t('soldOut') : s.variant || s.single ? `${t('addToBag')} · ${money(s.shown.price * s.qty, locale)}` : t('addToBag')}
        </Button>
      </Appear>

      <Sheet open={need} onClose={() => setNeed(false)} title={t('selectSize')}>
        <View style={{ gap: 18, paddingBottom: 8 }}>
          <SizeGrid variants={s.variants} size={s.size} onPick={(x) => { s.setSize(x); put(s.variants.find((v) => v.size === x)); }} />
        </View>
      </Sheet>
      <SizeGuideSheet guide={p.sizeGuide} open={guide} onClose={() => setGuide(false)} />
      <AddedSheet p={p} v={added} color={s.color} onClose={() => setAdded(null)} />
    </View>
  );
}

const Fact = ({ k, v }: { k: string; v: string }) => <View style={{ flexDirection: 'row', gap: 16 }}><T size={14} tone="muted" style={{ width: 104 }}>{k}</T><T size={14} style={{ flex: 1 }}>{v}</T></View>;

/** What the website shows in its bag drawer: the piece is in, change how many, or go and pay. */
function AddedSheet({ p, v, color, onClose }: { p: any; v: any; color: any; onClose: () => void }) {
  const t = useTranslations('product');
  const tb = useTranslations('bag');
  const locale = useLocale();
  const bag = useBag();
  const router = useRouter();
  const [x, setX] = useState<any>(v); // still drawn while the sheet slides away
  if (v && v !== x) setX(v);
  const line = bag.items.find((i) => i.variant === x?._id);
  const go = (href: '/bag' | '/checkout') => {
    onClose();
    router.navigate(href);
  };
  return (
    <Sheet
      open={!!v}
      onClose={onClose}
      title={t('added')}
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button variant="outline" style={{ flex: 1 }} onPress={() => go('/bag')} testID="view-bag">{tb('viewBag')}</Button>
          <Button style={{ flex: 1 }} onPress={() => go('/checkout')}>{tb('checkout')}</Button>
        </View>
      }
    >
      {x && (
        <View style={{ flexDirection: 'row', gap: 16, paddingBottom: 20 }}>
          <Img src={color?.images?.[0]} w={86} ratio={3 / 4} />
          <View style={{ flex: 1, justifyContent: 'space-between' }}>
            <View style={{ gap: 3 }}>
              <T numberOfLines={2}>{tx(p.title, locale)}</T>
              <T size={13} tone="muted">{tx(color?.name, locale)} · {x.size}</T>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 6 }}>
              {line && <Stepper small qty={line.qty} max={Math.min(20, x.stock)} onChange={(n) => bag.setQty(x._id, n)} />}
              <Price price={x.price * (line?.qty ?? 1)} original={x.onSale ? x.original * (line?.qty ?? 1) : undefined} />
            </View>
          </View>
        </View>
      )}
    </Sheet>
  );
}

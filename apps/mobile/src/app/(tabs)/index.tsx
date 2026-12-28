import { tx } from '@otd/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { useIsFocused, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, Extrapolation, FadeInDown, interpolate, runOnJS, type SharedValue, useReducedMotion, useAnimatedReaction, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { open } from '@/lib/links';
import { GUTTER, useColors } from '@/lib/theme';
import { useConfig } from '@/shop/data';
import { ProductGrid, Rail } from '@/shop/product-card';
import { Button, Display, Failed, hair, HEADER, Icon, IconButton, Img, Label, Refresh, Skeleton, T, Tap, TextLink } from '@/ui';

const DEPT_PHOTOS = [
  ['women', '1779398645672-14d75d0a28e9'],
  ['men', '1586057708056-6149710c46cd'],
  ['kids', '1645777154434-5150e82fe3c6'],
] as const;

export default function Home() {
  const t = useTranslations();
  const locale = useLocale();
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const router = useRouter();
  const focused = useIsFocused();
  const config = useConfig();
  const home = useLoad<any>(() => api('/content/home'), [], { focus: false });
  const d = home.data;
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const heroH = Math.round(height * 0.8);
  const [over, setOver] = useState(true); // white status bar and icons while they sit on the photo
  useAnimatedReaction(() => y.value < heroH - 110, (now, was) => {
    if (now !== was) runOnJS(setOver)(now);
  });

  const hero = d?.banners?.find((b: any) => b.placement === 'HERO');
  const ctas: [string, string][] = [
    ...(hero?.link ? ([[hero.link, tx(hero.cta, locale) || t('home.shopNow')]] as [string, string][]) : []),
    ...([['/women', t('home.ctaWomen')], ['/men', t('home.ctaMen')]] as [string, string][]).filter(([h]) => h !== hero?.link),
  ];
  const edits = (d?.banners ?? []).filter((b: any) => b.placement === 'EDIT').slice(0, 3);
  const ticker: string[] = config?.ticker?.[locale] ?? [];
  const card = Math.round(width * 0.72);

  if (!d && !home.loading) return <View style={{ flex: 1, backgroundColor: c.canvas, justifyContent: 'center' }}><Failed error={home.error} onRetry={home.retry} /></View>;

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      {focused && <StatusBar style={over ? 'light' : c.dark ? 'light' : 'dark'} />}
      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} refreshControl={<Refresh refreshing={home.refreshing} onRefresh={() => void home.refresh()} />} testID="home">
        <Hero y={y} height={heroH} image={hero?.image}>
          {d && (
            <Animated.View entering={FadeInDown.duration(700).delay(150)} style={{ gap: 14 }}>
              <Label tone="white" style={{ opacity: 0.85 }}>{tx(hero?.kicker, locale) || t('hero.kicker')}</Label>
              <Display italic tone="white" size={60} style={locale === 'ar' ? undefined : { lineHeight: 60 }}>{tx(hero?.title, locale) || t('hero.title')}</Display>
              <T tone="white" size={15.5} style={{ opacity: 0.88, maxWidth: 320 }}>{tx(hero?.subtitle, locale) || t('hero.subtitle')}</T>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                <Button variant="light" onPress={() => open(ctas[0][0])} testID="hero-cta">{ctas[0][1]}</Button>
                {ctas[1] && (
                  <Tap onPress={() => open(ctas[1][0])} style={s.ghost}><Label tone="white">{ctas[1][1]}</Label></Tap>
                )}
              </View>
            </Animated.View>
          )}
        </Hero>

        {ticker.length > 0 && <Ticker items={ticker} />}

        {/* Departments */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={card + 8} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 8, paddingTop: 28 }}>
          {DEPT_PHOTOS.map(([k, photo]) => (
            <Tap key={k} scale={0.985} dim={0.92} onPress={() => router.push(`/${k}`)} testID={`dept-${k}`}>
              <Img src={`https://images.unsplash.com/photo-${photo}?w=900&h=1125&fit=crop&crop=faces,center&auto=format&q=80`} w={card} ratio={4 / 5} />
              <LinearGradient colors={['transparent', 'rgba(0,0,0,0.6)']} style={s.shade} />
              <View style={s.deptRow}>
                <Display tone="white" size={38}>{t(`nav.${k}`)}</Display>
                <Icon name="arrow" color="#ffffff" />
              </View>
            </Tap>
          ))}
        </ScrollView>

        {!d ? (
          <View style={{ padding: GUTTER, paddingTop: 56, gap: 20 }}>
            <Skeleton style={{ height: 30, width: 150 }} />
            <View style={{ flexDirection: 'row', gap: 10 }}>{[0, 1, 2].map((i) => <Skeleton key={i} style={{ width: width * 0.44, aspectRatio: 3 / 4 }} />)}</View>
          </View>
        ) : (
          <>
            {d.newIn?.length > 0 && <View><Head title={t('home.newIn')} href="/search?sort=newest" /><Rail items={d.newIn} /></View>}

            {edits.length > 0 && (
              <View style={{ paddingTop: 72, gap: 40 }}>
                <Display size={52} style={{ paddingHorizontal: GUTTER }}>{t('home.theEdit')}</Display>
                {edits.map((b: any, i: number) => {
                  const w = [width - GUTTER, width * 0.68, width][i];
                  return (
                    <Tap key={b._id} scale={0.99} dim={0.92} onPress={() => open(b.link || '/')} style={{ width: w, alignSelf: i === 1 ? 'flex-end' : 'flex-start' }}>
                      <Img src={b.image} w={w} ratio={[4 / 5, 3 / 4, 16 / 11][i]} />
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 14, paddingStart: i === 1 ? 0 : GUTTER, paddingEnd: i === 0 ? 0 : GUTTER, gap: 12 }}>
                        <Display size={27} style={{ flex: 1 }}>{tx(b.title, locale)}</Display>
                        <Icon name="arrow" size={20} />
                      </View>
                    </Tap>
                  );
                })}
              </View>
            )}

            {d.looks?.length > 0 && (
              <View style={{ marginTop: 72, paddingVertical: 48, backgroundColor: c.wash }}>
                <View style={{ paddingHorizontal: GUTTER, gap: 10, marginBottom: 26 }}>
                  <Display italic size={42}>{t('home.looks')}</Display>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
                    <T tone="muted" size={14} style={{ flex: 1 }}>{t('home.looksSub')}</T>
                    <TextLink onPress={() => router.navigate('/looks')}>{t('common.viewAll')}</TextLink>
                  </View>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={card + 12} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12 }}>
                  {d.looks.map((l: any) => (
                    <Tap key={l._id} scale={0.985} dim={0.92} style={{ width: card }} onPress={() => router.push(`/looks/${l._id}`)}>
                      <Img src={l.cover} w={card} ratio={4 / 5} />
                      <Label size={9.5} tone="muted" style={{ marginTop: 14 }}>{tx(l.seller?.storeName, locale)}</Label>
                      <Display size={23} style={{ marginTop: 3 }}>{tx(l.title, locale)}</Display>
                    </Tap>
                  ))}
                </ScrollView>
              </View>
            )}

            {d.best?.length > 0 && <View><Head title={t('home.bestSellers')} href="/search?sort=best" /><ProductGrid items={d.best.slice(0, 6)} /></View>}

            {d.brands?.length > 0 && (
              <View>
                <Head title={t('home.brands')} href="/brands" />
                {d.brands.slice(0, 6).map((b: any) => (
                  <Tap key={b._id} scale={1} dim={0.5} onPress={() => router.push(`/brands/${b.slug}`)} style={[s.brand, { borderColor: c.line }]}>
                    <Display size={31} numberOfLines={1} style={{ flex: 1 }}>{tx(b.storeName, locale)}</Display>
                    <Icon name="arrow" size={20} />
                  </Tap>
                ))}
                <View style={{ height: hair, backgroundColor: c.line }} />
              </View>
            )}

            {d.sale?.length > 0 && <View><Head title={t('home.onSale')} href="/search?onSale=true" /><Rail items={d.sale} /></View>}

            <View style={{ alignItems: 'center', gap: 12, paddingTop: 88, paddingBottom: 56, paddingHorizontal: 40 }}>
              <Display size={56}>OTD</Display>
              <T tone="muted" size={14} center>{t('footer.tagline')}</T>
              <Label size={9.5} tone="muted" center>{t('footer.payments')}</Label>
            </View>
          </>
        )}
      </Animated.ScrollView>
      <HomeHeader y={y} from={heroH - 110} over={over} />
    </View>
  );
}

function Hero({ y, height, image, children }: { y: SharedValue<number>; height: number; image?: string; children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const drift = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * 0.35 }, { scale: interpolate(y.value, [-200, 0, height], [1.3, 1.04, 1.14], Extrapolation.CLAMP) }] }));
  const fade = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, height * 0.6], [1, 0], Extrapolation.CLAMP) }));
  return (
    <View style={{ height, overflow: 'hidden', backgroundColor: '#171717' }}>
      <Animated.View style={[StyleSheet.absoluteFill, drift]}>
        {image && <Img src={image} w={width} style={{ height, backgroundColor: '#171717' }} priority="high" transition={600} />}
        <LinearGradient colors={['rgba(0,0,0,0.32)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.08)', 'rgba(0,0,0,0.68)']} locations={[0, 0.22, 0.45, 1]} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[s.heroText, fade]}>{children}</Animated.View>
    </View>
  );
}

/** The wordmark over the photo; once the page moves on it settles into a solid bar. */
function HomeHeader({ y, from, over }: { y: SharedValue<number>; from: number; over: boolean }) {
  const c = useColors();
  const t = useTranslations('nav');
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const bg = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [from - 40, from], [0, 1], Extrapolation.CLAMP) }));
  const color = over ? '#ffffff' : c.ink;
  return (
    <View style={[s.header, { paddingTop: insets.top, height: insets.top + HEADER }]} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.canvas, borderBottomWidth: hair, borderColor: c.line }, bg]} pointerEvents="none" />
      <IconButton name="search" label={t('search')} color={color} onPress={() => router.push('/search')} testID="home-search" />
      <Display size={27} style={{ color }}>OTD</Display>
      <IconButton name="heart" label={t('wishlist')} color={color} onPress={() => router.push('/account/wishlist')} />
    </View>
  );
}

function Head({ title, href }: { title: string; href: string }) {
  const t = useTranslations('common');
  const router = useRouter();
  return (
    <View style={s.head}>
      <Display size={34} style={{ flex: 1 }} accessibilityRole="header">{title}</Display>
      <TextLink onPress={() => router.push(href as never)}>{t('viewAll')}</TextLink>
    </View>
  );
}

/** The announcement strip. Two copies side by side: when the first has left, the second stands where it began. */
function Ticker({ items }: { items: string[] }) {
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  const still = useReducedMotion(); // "remove animations" in the phone's settings: the strip is moved by hand instead
  useEffect(() => {
    if (!w || still) return;
    x.value = 0;
    x.value = withRepeat(withTiming(-w, { duration: w * 28, easing: Easing.linear }), -1);
    return () => cancelAnimation(x);
  }, [w, x, still]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const run = [...items, ...items, ...items];
  if (still)
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ backgroundColor: '#0a0a0a' }}>
        {items.map((m, i) => <Label key={i} size={10} tone="white" style={{ paddingVertical: 10, paddingHorizontal: 26 }}>{m}</Label>)}
      </ScrollView>
    );
  return (
    <View style={{ backgroundColor: '#0a0a0a', overflow: 'hidden', direction: 'ltr' }} accessible accessibilityLabel={items.join('. ')}>
      <Animated.View style={[{ flexDirection: 'row', width: 9999 }, a]}>
        {[0, 1].map((k) => (
          <View key={k} style={{ flexDirection: 'row' }} onLayout={k ? undefined : (e) => setW(Math.round(e.nativeEvent.layout.width))}>
            {run.map((m, i) => <Label key={i} size={10} tone="white" style={{ paddingVertical: 10, paddingHorizontal: 26 }}>{m}</Label>)}
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  heroText: { position: 'absolute', left: GUTTER, right: GUTTER, bottom: 36 },
  ghost: { borderWidth: 1, borderColor: '#ffffff', minHeight: 50, paddingHorizontal: 24, justifyContent: 'center' },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '50%' },
  deptRow: { position: 'absolute', left: 18, right: 18, bottom: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8 },
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: 16, paddingHorizontal: GUTTER, paddingTop: 72, paddingBottom: 22 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: GUTTER, minHeight: 78, borderTopWidth: hair },
});

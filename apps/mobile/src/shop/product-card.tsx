import { firstImage, tx } from '@otd/shared';
import { usePathname, useRouter } from 'expo-router';
import { memo } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useAttempt } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useAuth, useWish } from '@/lib/store';
import { GUTTER, useColors } from '@/lib/theme';
import { hair, Icon, Img, Label, Price, Skeleton, T, Tap, tick, toast } from '@/ui';

export function Heart({ productId, size = 20, chip }: { productId: string; size?: number; chip?: boolean }) {
  const t = useTranslations('product');
  const c = useColors();
  const { me } = useAuth();
  const wish = useWish();
  const router = useRouter();
  const pathname = usePathname();
  const attempt = useAttempt();
  const on = wish.ids.has(productId);
  const pop = useSharedValue(1);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  return (
    <Tap
      accessibilityLabel={on ? t('wishlistRemove') : t('wishlistAdd')}
      hitSlop={6}
      style={[s.heart, chip && { backgroundColor: c.glass, borderRadius: 22 }]}
      onPress={() => {
        if (!me) {
          toast(t('signInWishlist'));
          return router.push(`/login?next=${encodeURIComponent(pathname)}`);
        }
        tick();
        pop.value = withSequence(withTiming(0.7, { duration: 90 }), withSpring(1, { damping: 9, stiffness: 260 }));
        attempt(() => wish.toggle(productId));
      }}
    >
      <Animated.View style={a}><Icon name="heart" size={size} fill={on || (chip ? false : 'rgba(255,255,255,0.86)')} color={chip ? c.ink : '#0a0a0a'} /></Animated.View>
    </Tap>
  );
}

const Flag = ({ children }: { children: React.ReactNode }) => {
  const c = useColors();
  return <View style={[s.flag, { backgroundColor: c.canvas }]}><Label size={9.5} style={{ letterSpacing: 1 }}>{children}</Label></View>;
};

/** `pad` insets the words when the photo runs to the edge of the screen. */
export const ProductCard = memo(function ProductCard({ p, w, pad = 0 }: { p: any; w: number; pad?: number }) {
  const t = useTranslations('product');
  const c = useColors();
  const locale = useLocale();
  const router = useRouter();
  const pct = p.onSale && p.price > p.effectivePrice ? Math.round((1 - p.effectivePrice / p.price) * 100) : 0;
  return (
    <View style={{ width: w }}>
      <Tap scale={0.985} dim={0.9} onPress={() => router.push(`/p/${p.slug}`)} accessibilityLabel={`${tx(p.title, locale)}, ${tx(p.seller?.storeName, locale)}`} testID={`product-${p.slug}`}>
        <Img src={firstImage(p)} w={w} ratio={3 / 4} />
        {(pct > 0 || p.totalStock === 0) && (
          <View style={s.flags}>
            {pct > 0 && <Flag>{`\u200E−${pct}%`}</Flag>}
            {p.totalStock === 0 && <Flag>{t('soldOut')}</Flag>}
          </View>
        )}
        <View style={{ paddingHorizontal: pad, paddingTop: 12, gap: 3 }}>
          <Label size={9.5} tone="muted" numberOfLines={1}>{tx(p.seller?.storeName, locale)}</Label>
          <T size={13.5} numberOfLines={1}>{tx(p.title, locale)}</T>
          <Price size={13.5} price={p.effectivePrice} original={p.onSale ? p.price : undefined} />
          {p.colors?.length > 1 && (
            <View style={s.dots}>
              {p.colors.slice(0, 5).map((x: any, i: number) => <View key={i} style={[s.colorDot, { backgroundColor: x.hex, borderColor: c.subtle }]} />)}
            </View>
          )}
        </View>
      </Tap>
      <View style={s.heartAt}><Heart productId={p._id} /></View>
    </View>
  );
});

/** Two photos side by side with a hairline of air between them, edge to edge. */
export function ProductGrid({ items }: { items: any[] }) {
  const { width } = useWindowDimensions();
  const w = (width - 2) / 2;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 2, rowGap: 30 }}>
      {items.map((p) => <ProductCard key={p._id} p={p} w={w} pad={12} />)}
    </View>
  );
}

export function Rail({ items }: { items: any[] }) {
  const { width } = useWindowDimensions();
  const w = Math.round(width * 0.44);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={w + 10} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 10 }}>
      {items.map((p) => <ProductCard key={p._id} p={p} w={w} />)}
    </ScrollView>
  );
}

export function GridSkeleton({ rows = 3 }: { rows?: number }) {
  const { width } = useWindowDimensions();
  const w = (width - 2) / 2;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 2, rowGap: 30 }}>
      {Array.from({ length: rows * 2 }, (_, i) => (
        <View key={i} style={{ width: w, gap: 10 }}>
          <Skeleton style={{ width: w, aspectRatio: 3 / 4 }} />
          <Skeleton style={{ height: 10, width: '50%', marginStart: 12 }} />
          <Skeleton style={{ height: 10, width: '70%', marginStart: 12 }} />
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  heart: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heartAt: { position: 'absolute', top: 2, right: 2 },
  flags: { position: 'absolute', top: 10, left: 10, gap: 5, alignItems: 'flex-start' },
  flag: { paddingHorizontal: 7, paddingVertical: 3 },
  dots: { flexDirection: 'row', gap: 5, paddingTop: 5 },
  colorDot: { width: 10, height: 10, borderRadius: 5, borderWidth: hair },
});

import { tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from '@/lib/i18n';
import { GUTTER, useColors } from '@/lib/theme';
import { DEPTS, useCategories } from '@/shop/data';
import { Display, hair, Icon, Img, Label, Skeleton, T, Tap } from '@/ui';

/** The website's menu as a screen of its own: a department, its categories, and the shortcuts. */
export default function Shop() {
  const t = useTranslations();
  const locale = useLocale();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const cats = useCategories();
  const [dept, setDept] = useState<(typeof DEPTS)[number]>('WOMEN');
  const d = dept.toLowerCase();
  const roots = cats.filter((x) => !x.parent && x.departments.includes(dept));
  const kids = (id: string) => cats.filter((x) => x.parent === id && x.departments.includes(dept));
  const w = (width - GUTTER * 2 - 10) / 2;
  const more: [string, string][] = [
    [`/${d}`, t('common.viewAll')],
    [`/${d}?sort=newest`, t('nav.new')],
    [`/${d}?onSale=true`, t('nav.sale')],
    ['/brands', t('nav.brands')],
  ];
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: GUTTER, paddingTop: 10 }}>
        <Tap scale={0.99} onPress={() => router.push('/search')} style={[s.search, { backgroundColor: c.wash }]} testID="shop-search">
          <Icon name="search" size={18} color={c.muted} />
          <T tone="muted" size={14.5} numberOfLines={1} style={{ flex: 1 }}>{t('nav.searchPlaceholder')}</T>
        </Tap>
        <View style={{ flexDirection: 'row', gap: 24, paddingTop: 20, paddingBottom: 14 }}>
          {DEPTS.map((x) => (
            <Tap key={x} haptic onPress={() => setDept(x)} accessibilityRole="tab" accessibilityState={{ selected: x === dept }} hitSlop={8}>
              <Display size={29} tone={x === dept ? 'ink' : 'subtle'}>{t(`nav.${x.toLowerCase()}`)}</Display>
            </Tap>
          ))}
        </View>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <Animated.View key={dept} entering={FadeIn.duration(260)}>
          <View style={{ borderTopWidth: hair, borderColor: c.line }}>
            {more.map(([href, label]) => (
              <Tap key={href} scale={1} dim={0.5} onPress={() => router.push(href as never)} style={[s.row, { borderColor: c.line }]}>
                <Label size={12}>{label}</Label>
                <Icon name="next" size={14} color={c.muted} />
              </Tap>
            ))}
          </View>
          <View style={s.grid}>
            {!cats.length && [0, 1, 2, 3].map((i) => <Skeleton key={i} style={{ width: w, aspectRatio: 4 / 5 }} />)}
            {roots.map((r) => (
              <View key={r._id} style={{ width: w }}>
                <Tap scale={0.985} dim={0.9} onPress={() => router.push(`/c/${encodeURIComponent(r.slug)}?department=${d}`)} testID={`cat-${r.slug}`}>
                  <Img src={r.image} w={w} ratio={4 / 5} />
                  <Display size={20} style={{ marginTop: 10 }}>{tx(r.name, locale)}</Display>
                </Tap>
                {kids(r._id).slice(0, 4).map((k) => (
                  <Tap key={k._id} onPress={() => router.push(`/c/${encodeURIComponent(k.slug)}?department=${d}`)} hitSlop={3} dim={0.5} style={{ paddingTop: 6 }}>
                    <T size={13.5} tone="muted" numberOfLines={1}>{tx(k.name, locale)}</T>
                  </Tap>
                ))}
              </View>
            ))}
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 54, paddingHorizontal: GUTTER, borderBottomWidth: hair },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 10, rowGap: 30, paddingHorizontal: GUTTER, paddingTop: 26 },
});

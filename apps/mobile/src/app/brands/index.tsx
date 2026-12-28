import { tx } from '@otd/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { GUTTER, useColors } from '@/lib/theme';
import { SearchButton } from '@/shop/search-button';
import { Display, hair, Icon, Img, Screen, T, Tap } from '@/ui';

export default function Brands() {
  const t = useTranslations('nav');
  const locale = useLocale();
  const c = useColors();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const q = useLoad<any[]>(() => api('/brands'), [], { focus: false });
  const groups: Record<string, any[]> = {};
  for (const b of q.data ?? []) (groups[(tx(b.storeName, locale)[0] ?? '#').toUpperCase()] ??= []).push(b);
  return (
    <Screen load={q} large={t('brands')} right={<SearchButton />}>
      <View style={{ gap: 3, marginHorizontal: -GUTTER }}>
        {q.data?.slice(0, 3).map((b) => (
          <Tap key={b._id} scale={0.99} dim={0.92} onPress={() => router.push(`/brands/${b.slug}`)}>
            <Img src={b.banner} w={width} ratio={16 / 11} />
            <LinearGradient colors={['transparent', 'rgba(0,0,0,0.6)']} style={StyleSheet.absoluteFill} />
            <View style={{ position: 'absolute', left: GUTTER, right: GUTTER, bottom: 16, gap: 4 }}>
              <Display size={34} tone="white">{tx(b.storeName, locale)}</Display>
              <T size={13.5} tone="white" numberOfLines={2} style={{ opacity: 0.85 }}>{tx(b.description, locale)}</T>
            </View>
          </Tap>
        ))}
      </View>
      <View style={{ paddingTop: 44, gap: 28 }}>
        {Object.keys(groups).sort().map((k) => (
          <View key={k}>
            <Display size={34} style={{ marginBottom: 6 }}>{k}</Display>
            {groups[k].map((b) => (
              <Tap key={b._id} scale={1} dim={0.5} onPress={() => router.push(`/brands/${b.slug}`)} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52, borderTopWidth: hair, borderColor: c.line }}>
                <T size={16} style={{ flex: 1 }}>{tx(b.storeName, locale)}</T>
                <Icon name="next" size={14} color={c.muted} />
              </Tap>
            ))}
          </View>
        ))}
      </View>
    </Screen>
  );
}

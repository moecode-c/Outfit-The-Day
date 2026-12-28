import { tx } from '@otd/shared';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { api } from '@/lib/api';
import { useLocale, useTranslations } from '@/lib/i18n';
import { GUTTER, useColors } from '@/lib/theme';
import { Listing } from '@/shop/listing';
import { BagButton } from '@/shop/search-button';
import { Display, Img, Label, Skeleton, Stars, T, Tap } from '@/ui';
import { listingParams } from '../search';

export default function Brand() {
  const sp = useLocalSearchParams<{ slug: string }>();
  const t = useTranslations();
  const locale = useLocale();
  const c = useColors();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const [d, setD] = useState<any>(null);
  const load = useCallback(async (query: string) => {
    const r = await api(`/brands/${encodeURIComponent(sp.slug)}${query}`);
    setD(r);
    return r.products;
  }, [sp.slug]);
  const s = d?.seller;
  const h = Math.round(height * 0.5);
  return (
    <Listing
      title={tx(s?.storeName, locale)}
      initial={listingParams(sp)}
      load={load}
      hideSeller
      right={<BagButton chip />}
      coverHeight={h}
      cover={
        <View>
          <View style={{ height: h, backgroundColor: '#171717' }}>
            {s ? <Img src={s.banner} w={width} style={{ height: h }} contentPosition="top" /> : <Skeleton style={{ height: h }} />}
            <LinearGradient colors={['rgba(0,0,0,0.25)', 'transparent', 'rgba(0,0,0,0.7)']} style={StyleSheet.absoluteFill} />
            {s && (
              <View style={{ position: 'absolute', left: GUTTER, right: GUTTER, bottom: 22, gap: 8 }}>
                {!!s.logo && <Img src={s.logo} w={52} style={{ height: 52, borderRadius: 26 }} />}
                <Display size={42} tone="white">{tx(s.storeName, locale)}</Display>
                <T tone="white" size={14.5} style={{ opacity: 0.88 }}>{tx(s.description, locale)}</T>
              </View>
            )}
          </View>
          {s?.ratingCount > 0 && <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center', paddingHorizontal: GUTTER, paddingTop: 18 }}><Stars value={s.rating} /><T size={13} tone="muted">{s.rating} ({s.ratingCount})</T></View>}
          {d?.looks?.length > 0 && (
            <View style={{ paddingTop: 26 }}>
              <Label style={{ paddingHorizontal: GUTTER, marginBottom: 14 }}>{t('nav.looks')}</Label>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 10 }}>
                {d.looks.map((l: any) => (
                  <Tap key={l._id} onPress={() => router.push(`/looks/${l._id}`)} style={{ width: 180 }}>
                    <Img src={l.cover} w={180} ratio={4 / 5} />
                    <Display size={17} style={{ marginTop: 8 }} numberOfLines={1}>{tx(l.title, locale)}</Display>
                  </Tap>
                ))}
              </ScrollView>
            </View>
          )}
          <View style={{ height: 24 }} />
        </View>
      }
      footer={tx(s?.returnPolicy, locale) ? (
        <View style={{ margin: GUTTER, marginTop: 44, paddingTop: 22, borderTopWidth: 1, borderColor: c.ink, gap: 10 }}>
          <Label>{t('seller.returnPolicy')}</Label>
          <T size={14} tone="muted">{tx(s.returnPolicy, locale)}</T>
        </View>
      ) : undefined}
    />
  );
}

import { tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { GUTTER } from '@/lib/theme';
import { Display, Empty, Img, Label, PageTitle, Screen, Skeleton, T, Tap } from '@/ui';

export default function Looks() {
  const t = useTranslations('home');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const q = useLoad<any[]>(() => api('/looks?limit=24'), [], { focus: false });
  return (
    <Screen
      back={false}
      title={t('looks')}
      load={q}
      large={<PageTitle sub={<T tone="muted">{t('looksSub')}</T>}>{t('looks')}</PageTitle>}
      skeleton={<Skeleton style={{ width: '100%', aspectRatio: 4 / 5 }} />}
    >
      {q.data && !q.data.length && <Empty icon="hanger">{tc('empty')}</Empty>}
      <View style={{ gap: 46 }}>
        {q.data?.map((l, i) => {
          // A magazine's rhythm: full width, then set in from one side, then from the other.
          const inset = i % 3 ? 56 : 0;
          const w = width - (inset ? GUTTER + inset : 0);
          return (
            <Tap key={l._id} scale={0.99} dim={0.92} onPress={() => router.push(`/looks/${l._id}`)} testID={`look-${i}`} style={{ width: w, marginStart: i % 3 === 2 ? inset : inset ? 0 : -GUTTER }}>
              <Img src={l.cover} w={w} ratio={4 / 5} />
              <View style={{ paddingHorizontal: inset ? 0 : GUTTER, paddingTop: 14, gap: 3 }}>
                <Label size={9.5} tone="muted">{tx(l.seller?.storeName, locale)}</Label>
                <Display size={27}>{tx(l.title, locale)}</Display>
              </View>
            </Tap>
          );
        })}
      </View>
    </Screen>
  );
}

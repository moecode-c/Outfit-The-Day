import { tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useAuth } from '@/lib/store';
import { MenuRow, PageTitle, Screen, T } from '@/ui';

export default function SellerMore() {
  const t = useTranslations('seller');
  const ta = useTranslations('app');
  const locale = useLocale();
  const router = useRouter();
  const s = useAuth().me?.seller;
  return (
    <Screen back={false} title={ta('more')} large={<PageTitle sub={<T tone="muted" size={14}>{t('hub')}</T>}>{tx(s?.storeName, locale)}</PageTitle>}>
      <View>
        <MenuRow icon="hanger" label={t('looks')} onPress={() => router.push('/seller/looks')} />
        <MenuRow icon="ruler" label={t('sizeGuides')} onPress={() => router.push('/seller/size-guides')} />
        <MenuRow icon="coin" label={t('finance')} onPress={() => router.push('/seller/finance')} testID="more-finance" />
        <MenuRow icon="settings" label={t('store')} onPress={() => router.push('/seller/store')} testID="more-store" />
        {s && <MenuRow icon="eye" label={t('viewStore')} onPress={() => router.push(`/brands/${s.slug}`)} />}
        <MenuRow icon="store" label={ta('switchShop')} onPress={() => router.dismissTo('/')} />
      </View>
    </Screen>
  );
}

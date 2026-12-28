import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { useWish } from '@/lib/store';
import { GUTTER } from '@/lib/theme';
import { GridSkeleton, ProductGrid } from '@/shop/product-card';
import { BagButton } from '@/shop/search-button';
import { Button, Empty, Screen } from '@/ui';

export default function Wishlist() {
  const t = useTranslations('account');
  const tb = useTranslations('bag');
  const router = useRouter();
  const { ids, ready } = useWish();
  const q = useLoad<any[]>(() => api('/account/wishlist'), []);
  const items = (q.data ?? []).filter((p) => !ready || ids.has(p._id)); // hearts taken off here leave at once
  return (
    <Screen load={q} large={t('wishlist')} fallback="/account" right={<BagButton />} skeleton={<View style={{ marginHorizontal: -GUTTER }}><GridSkeleton /></View>}>
      {!items.length ? <Empty icon="heart" action={<Button onPress={() => router.navigate('/shop')}>{tb('continue')}</Button>}>{t('emptyWishlist')}</Empty> : <View style={{ marginHorizontal: -GUTTER }}><ProductGrid items={items} /></View>}
    </Screen>
  );
}

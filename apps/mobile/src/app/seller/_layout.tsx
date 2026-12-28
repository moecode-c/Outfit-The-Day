import { Stack, usePathname } from 'expo-router';
import { I18nManager } from 'react-native';
import { useColors } from '@/lib/theme';
import { Guarded } from '@/shop/auth';

export const unstable_settings = { anchor: '(tabs)' };

export default function SellerLayout() {
  const c = useColors();
  return (
    <Guarded path={usePathname()} allow={(m) => m.role === 'SELLER' && !!m.seller}>
      <Stack screenOptions={{ headerShown: false, animation: I18nManager.isRTL ? 'slide_from_left' : 'slide_from_right', contentStyle: { backgroundColor: c.canvas } }} />
    </Guarded>
  );
}

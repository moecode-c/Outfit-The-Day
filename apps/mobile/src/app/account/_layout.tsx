import { Stack, usePathname } from 'expo-router';
import { I18nManager } from 'react-native';
import { useColors } from '@/lib/theme';
import { Guarded } from '@/shop/auth';

export default function AccountLayout() {
  const c = useColors();
  const path = usePathname();
  return (
    <Guarded path={path}>
      <Stack screenOptions={{ headerShown: false, animation: I18nManager.isRTL ? 'slide_from_left' : 'slide_from_right', contentStyle: { backgroundColor: c.canvas } }} />
    </Guarded>
  );
}

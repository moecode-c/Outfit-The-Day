import { useRouter } from 'expo-router';
import { useTranslations } from '@/lib/i18n';
import { Button, Empty, Screen } from '@/ui';

export function NotFound() {
  const t = useTranslations('errorPage');
  const router = useRouter();
  return (
    <Screen large={t('notFoundTitle')}>
      <Empty icon="search" action={<Button variant="outline" onPress={() => router.replace('/')}>{t('home')}</Button>}>{t('notFoundText')}</Empty>
    </Screen>
  );
}
export default NotFound;

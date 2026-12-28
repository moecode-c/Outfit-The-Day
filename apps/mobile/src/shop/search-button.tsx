import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTranslations } from '@/lib/i18n';
import { useBag } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { IconButton } from '@/ui';

export function SearchButton() {
  const router = useRouter();
  const t = useTranslations('nav');
  return (
    <>
      <IconButton name="search" label={t('search')} onPress={() => router.push('/search')} testID="search" />
      <BagButton />
    </>
  );
}
/** `chip`: on top of a photo, on its own small ground so it can always be seen. */
export function BagButton({ chip }: { chip?: boolean }) {
  const router = useRouter();
  const t = useTranslations('nav');
  const { count } = useBag();
  const c = useColors();
  return (
    <View style={chip ? { backgroundColor: c.glass, borderRadius: 22 } : undefined}>
      <IconButton name="bag" label={t('bag')} badge={count} onPress={() => router.navigate('/bag')} testID="bag-button" />
    </View>
  );
}

import { useRouter } from 'expo-router';
import { useTranslations } from '@/lib/i18n';
import { ADMIN, useCan } from '@/panel/admin';
import { MenuRow, Screen } from '@/ui';

const IN_TABS = ['dashboard', 'orders', 'products', 'sellers'];

export default function AdminMore() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const router = useRouter();
  const can = useCan();
  return (
    <Screen back={false} large={ta('more')}>
      {ADMIN.filter(([, k, p]) => !IN_TABS.includes(k) && can(p)).map(([href, k, , icon]) => <MenuRow key={k} icon={icon} label={t(k)} onPress={() => router.push(href as never)} testID={`admin-${k}`} />)}
      <MenuRow icon="store" label={ta('switchShop')} onPress={() => router.dismissTo('/')} />
    </Screen>
  );
}

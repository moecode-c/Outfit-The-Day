import { Tabs } from 'expo-router';
import { useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { useCan } from '@/panel/admin';
import { BottomSpace, TabBar } from '@/ui';

export default function AdminTabs() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const c = useColors();
  const can = useCan();
  const all = [
    { name: 'index', icon: 'chart', label: t('dashboard'), perm: '' },
    { name: 'orders', icon: 'box', label: t('orders'), perm: 'orders' },
    { name: 'products', icon: 'tag', label: t('products'), perm: 'products' },
    { name: 'sellers', icon: 'store', label: t('sellers'), perm: 'sellers' },
    { name: 'more', icon: 'more', label: ta('more'), perm: '' },
  ];
  return (
    <BottomSpace.Provider value={1}>
      <Tabs tabBar={(p) => <TabBar tabs={all.filter((x) => can(x.perm))} state={p.state} onOpen={p.navigateToTab} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.canvas } }}>
        {all.map((x) => <Tabs.Screen key={x.name} name={x.name} />)}
      </Tabs>
    </BottomSpace.Provider>
  );
}

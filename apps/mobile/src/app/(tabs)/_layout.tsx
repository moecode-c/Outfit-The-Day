import { Tabs } from 'expo-router';
import { useTranslations } from '@/lib/i18n';
import { useBag } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { BottomSpace, TabBar } from '@/ui';

export const unstable_settings = { anchor: 'index' };

/** The bar takes its own room under the screens, so they need no space for it. */
export default function TabsLayout() {
  const t = useTranslations('app');
  const c = useColors();
  const { count } = useBag();
  const tabs = [
    { name: 'index', icon: 'home', label: t('home') },
    { name: 'shop', icon: 'search', label: t('shop') },
    { name: 'looks', icon: 'hanger', label: t('looks') },
    { name: 'bag', icon: 'bag', label: t('bag'), badge: count },
    { name: 'account', icon: 'user', label: t('account') },
  ];
  return (
    <BottomSpace.Provider value={1}>
      <Tabs backBehavior="initialRoute" tabBar={(p) => <TabBar tabs={tabs} state={p.state} onOpen={p.navigateToTab} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.canvas } }}>
        {tabs.map((x) => <Tabs.Screen key={x.name} name={x.name} />)}
      </Tabs>
    </BottomSpace.Provider>
  );
}

import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useTranslations } from '@/lib/i18n';
import { useAuth } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { BottomSpace, T, TabBar } from '@/ui';

export default function SellerTabs() {
  const t = useTranslations('seller');
  const ta = useTranslations('app');
  const c = useColors();
  const { me } = useAuth();
  const s = me?.seller;
  const tabs = [
    { name: 'index', icon: 'chart', label: t('dashboard') },
    { name: 'orders', icon: 'box', label: t('orders') },
    { name: 'products', icon: 'tag', label: t('products') },
    { name: 'returns', icon: 'undo', label: t('returns') },
    { name: 'more', icon: 'more', label: ta('more') },
  ];
  return (
    <BottomSpace.Provider value={1}>
      <Tabs
        tabBar={(p) => (
          <View>
            {s?.status === 'SUSPENDED' && <View style={{ backgroundColor: c.danger, paddingHorizontal: 20, paddingVertical: 10 }}><T size={13} style={{ color: '#ffffff' }}>{t('suspendedBanner', { reason: s.statusReason || '—' })}</T></View>}
            <TabBar tabs={tabs} state={p.state} onOpen={p.navigateToTab} />
          </View>
        )}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.canvas } }}
      >
        {tabs.map((x) => <Tabs.Screen key={x.name} name={x.name} />)}
      </Tabs>
    </BottomSpace.Provider>
  );
}

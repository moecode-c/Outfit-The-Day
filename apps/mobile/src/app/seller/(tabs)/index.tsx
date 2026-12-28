import { date, money, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useAuth } from '@/lib/store';
import { BarChart, Row } from '@/panel/kit';
import { OrderStatus } from '@/shop/status';
import { Button, Card, IconButton, PageTitle, Screen, Section, Stat, Stats, T, TextLink } from '@/ui';

export default function SellerDashboard() {
  const t = useTranslations('seller');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const { me } = useAuth();
  const q = useLoad<any>(() => api('/seller/dashboard'), []);
  const d = q.data;
  const go = (p: string) => () => router.navigate(p as never);
  return (
    <Screen
      load={q}
      back={false}
      title={t('dashboard')}
      large={<PageTitle sub={<T tone="muted">{t('hub')}</T>}>{tx(me?.seller?.storeName, locale)}</PageTitle>}
      right={<IconButton name="store" label={ta('switchShop')} onPress={() => router.dismissTo('/')} testID="to-shop" />}
    >
      {d && (
        <>
          <Stats>
            <Stat label={t('today')} value={money(d.today.t, locale)} hint={`${d.today.n} ${t('orders').toLowerCase()}`} />
            <Stat label={t('thisMonth')} value={money(d.month.t, locale)} hint={`${d.month.n} ${t('orders').toLowerCase()}`} />
            <Stat label={t('newOrders')} value={d.newOrders} onPress={go('/seller/orders')} />
            <Stat label={t('toShip')} value={d.toShip} onPress={go('/seller/orders')} />
            <Stat label={t('proofs')} value={d.proofs} onPress={go('/seller/orders')} />
            <Stat label={t('pendingReturns')} value={d.pendingReturns} onPress={go('/seller/returns')} />
            <Stat label={t('commissionDue')} value={money(Math.max(0, d.commissionDue), locale)} onPress={go('/seller/finance')} />
            <Stat label={t('pendingProducts')} value={d.pendingProducts} onPress={go('/seller/products')} />
          </Stats>
          <View style={{ marginTop: 14 }}><Button full icon="plus" onPress={() => router.push('/seller/products/new')}>{t('newProduct')}</Button></View>
          <Section title={t('last30')}><BarChart data={d.chart} /></Section>
          <Section title={t('recentOrders')} right={<TextLink onPress={go('/seller/orders')}>{tc('viewAll')}</TextLink>}>
            <View style={{ gap: 10 }}>
              {!d.recent.length && <T tone="muted" center style={{ paddingVertical: 28 }}>{tc('empty')}</T>}
              {d.recent.map((s: any) => (
                <Card key={s._id} onPress={() => router.push(`/seller/orders/${s._id}`)}>
                  <Row><T size={14.5} weight={600}>{s.number}</T><T size={14.5}>{money(s.total, locale)}</T></Row>
                  <Row><T size={13} tone="muted" numberOfLines={1} style={{ flex: 1 }}>{[s.customer?.name, date(s.createdAt, locale)].filter(Boolean).join(' · ')}</T><OrderStatus s={s.status} /></Row>
                </Card>
              ))}
            </View>
          </Section>
        </>
      )}
    </Screen>
  );
}

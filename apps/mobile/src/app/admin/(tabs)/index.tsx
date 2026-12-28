import { money, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useAuth } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { useCan } from '@/panel/admin';
import { Display, hair, Icon, IconButton, Label, PageTitle, Screen, Section, Stat, Stats, T, Tap } from '@/ui';

export default function AdminDashboard() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const locale = useLocale();
  const c = useColors();
  const router = useRouter();
  const can = useCan();
  const { me } = useAuth();
  const q = useLoad<any>(() => api('/admin/dashboard'), []);
  const d = q.data;
  const alerts: [string, string, string][] = [
    ['pendingSellers', '/admin/sellers', 'sellers'],
    ['pendingProducts', '/admin/products', 'products'],
    ['pendingPayments', '/admin/finance', 'finance'],
    ['overdueInvoices', '/admin/finance', 'finance'],
    ['disputes', '/admin/returns', 'orders'],
  ];
  return (
    <Screen load={q} back={false} title={t('dashboard')} large={<PageTitle sub={<T tone="muted">{me?.name}</T>}>{t('panel')}</PageTitle>} right={<IconButton name="store" label={ta('switchShop')} onPress={() => router.dismissTo('/')} testID="to-shop" />}>
      {d && (
        <>
          <Stats>
            <Stat label={t('totalSales')} value={money(d.totalSales, locale)} hint={`${d.orders} ${t('orders').toLowerCase()}`} />
            <Stat label={t('commissionGross')} value={money(d.commissionGross, locale)} hint={`${t('couponCost')}: ${money(d.couponCost, locale)}`} />
            <Stat label={t('commissionNet')} value={money(d.commissionEarned, locale)} />
            <Stat label={t('commissionUnpaid')} value={money(d.commissionUnpaid, locale)} />
          </Stats>
          <T size={13.5} tone="muted" style={{ marginTop: 14 }}>{d.sellers} {t('sellers').toLowerCase()} · {d.customers} {t('customers').toLowerCase()}</T>
          <Section title={t('alerts')}>
            <View style={{ marginTop: -14 }}>
              {alerts.map(([k, href, perm]) => {
                const n = d.alerts[k];
                return (
                  <Tap key={k} scale={1} dim={0.5} disabled={!can(perm)} onPress={() => router.navigate(href as never)} style={{ flexDirection: 'row', alignItems: 'center', gap: 18, minHeight: 66, borderBottomWidth: hair, borderColor: c.line }}>
                    <Display size={30} tone={n ? 'ink' : 'subtle'} style={{ minWidth: 40 }}>{n}</Display>
                    <Label tone={n ? 'ink' : 'muted'} style={{ flex: 1 }}>{t(k)}</Label>
                    {can(perm) && <Icon name="next" size={14} color={c.muted} />}
                  </Tap>
                );
              })}
            </View>
          </Section>
          <Section title={t('topSellers')}>{d.topSellers.map((s: any, i: number) => <Rank key={s._id} n={i + 1} name={tx(s.name, locale)} value={money(s.total, locale)} />)}{!d.topSellers.length && <T tone="muted">—</T>}</Section>
          <Section title={t('topProducts')}>{d.topProducts.map((p: any, i: number) => <Rank key={p._id} n={i + 1} name={tx(p.title, locale)} value={String(p.soldCount)} onPress={() => router.push(`/p/${p.slug}`)} />)}{!d.topProducts.length && <T tone="muted">—</T>}</Section>
        </>
      )}
    </Screen>
  );
}

function Rank({ n, name, value, onPress }: { n: number; name: string; value: string; onPress?: () => void }) {
  return (
    <Tap scale={1} dim={0.5} disabled={!onPress} onPress={onPress} style={{ flexDirection: 'row', gap: 16, minHeight: 44, alignItems: 'center' }}>
      <T tone="muted" style={{ width: 18 }}>{n}</T><T style={{ flex: 1 }} numberOfLines={1}>{name}</T><T>{value}</T>
    </Tap>
  );
}

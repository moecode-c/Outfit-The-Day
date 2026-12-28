import { date, money, tx } from '@otd/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post } from '@/lib/api';
import { useAction, useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useCan } from '@/panel/admin';
import { gated } from '@/panel/gate';
import { signed } from '@/panel/invoice';
import { SellerStatus } from '@/shop/status';
import { Button, ErrorText, Fact, FileLink, IconButton, Input, PageTitle, ReasonSheet, Screen, Section, Stat, Stats, T, toast } from '@/ui';

function AdminSeller() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tu = useTranslations('auth');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const can = useCan();
  const showMoney = can('finance');
  const q = useLoad<any>(() => api(`/admin/sellers/${id}`), [id]);
  const fin = useLoad<any>(() => (showMoney ? api(`/admin/finance/sellers/${id}`).catch(() => null) : Promise.resolve(null)), [id, showMoney]);
  const s = q.data;
  const [sheet, setSheet] = useState<'' | 'reject' | 'suspend'>('');
  const [rate, setRate] = useState<string | null>(null);
  const act = useAction();
  const go = (action: string, body: any = {}) => void act.run(async () => { await post(`/admin/sellers/${id}/${action}`, body); setSheet(''); setRate(null); toast(tc('done')); await q.reload(); });
  const show = (x: 'reject' | 'suspend') => { act.reset(); setSheet(x); };
  const main = s && (
    s.status === 'PENDING' ? <><Button style={{ flex: 1 }} variant="outline" onPress={() => show('reject')}>{t('reject')}</Button><Button style={{ flex: 1 }} loading={act.busy && !sheet} onPress={() => go('approve')} testID="approve">{t('approve')}</Button></>
    : s.status === 'REJECTED' ? <Button style={{ flex: 1 }} loading={act.busy} onPress={() => go('approve')}>{t('approve')}</Button>
    : s.status === 'APPROVED' ? <Button style={{ flex: 1 }} variant="outline" onPress={() => show('suspend')}>{t('suspend')}</Button>
    : <Button style={{ flex: 1 }} loading={act.busy} onPress={() => go('reactivate')}>{t('reactivate')}</Button>
  );
  return (
    <Screen load={q} title={tx(s?.storeName, locale)} fallback="/admin/sellers" large={s && <PageTitle sub={s.statusReason ? <T size={14} tone="muted">{s.statusReason}</T> : undefined}>{tx(s.storeName, locale)}</PageTitle>} right={s && <IconButton name="eye" label={t('viewDocument')} onPress={() => router.push(`/brands/${s.slug}`)} />} footer={main && <View style={{ flexDirection: 'row', gap: 10 }}>{main}</View>}>
      {s && (
        <>
          <View style={{ marginBottom: 20 }}><SellerStatus s={s.status} /></View>
          {!sheet && <ErrorText error={act.error} />}
          {fin.data && (
            <Stats>
              <Stat label={ta('balance')} value={signed(fin.data.balance, locale)} />
              <Stat label={t('commissionGross')} value={money(fin.data.totals.commission, locale)} />
              <Stat label={t('couponCost')} value={money(fin.data.totals.couponCredits, locale)} />
              <Stat label={t('products')} value={s.productCount} hint={`${s.rating?.toFixed?.(1) ?? 0} ★ (${s.ratingCount ?? 0})`} />
            </Stats>
          )}
          <Section title={tc('details')}>
            <Fact k={ta('owner')}>{s.ownerName}</Fact>
            <Fact k={tu('email')}>{s.email}</Fact>
            <Fact k={tu('phone')}>{s.phone}</Fact>
            <Fact k={ta('account')}>{[s.user?.name, s.user?.email].filter(Boolean).join(' · ')}</Fact>
            <Fact k={ta('address')}>{s.businessAddress}</Fact>
            <Fact k={ta('taxNo')}>{s.taxNumber}</Fact>
            <Fact k="InstaPay">{s.instapayHandle}</Fact>
            <Fact k={tc('date')}>{date(s.createdAt, locale)}</Fact>
          </Section>
          <Section title={t('documents')}>
            {s.nationalIdFile && <FileLink path={s.nationalIdFile} icon="file">{ta('nationalId')}</FileLink>}
            {s.commercialRegisterFile && <FileLink path={s.commercialRegisterFile} icon="file">{ta('commercialRegister')}</FileLink>}
            {!s.nationalIdFile && !s.commercialRegisterFile && <T tone="muted">—</T>}
          </Section>
          <Section title={t('commissionOverride')}>
            <View style={{ gap: 16 }}>
              <Input number="decimal" dir="ltr" accessibilityLabel={t('commissionOverride')} hint={ta('rateDefault')} placeholder="—" value={rate ?? String(s.commissionRate ?? '')} onChangeText={setRate} />
              <Button full variant="outline" disabled={rate === null} loading={act.busy && !sheet} onPress={() => go('commission', { commissionRate: rate === '' ? null : Number(rate) })}>{tc('save')}</Button>
            </View>
          </Section>
        </>
      )}
      <ReasonSheet open={!!sheet} title={sheet === 'reject' ? t('reject') : t('suspend')} onClose={() => setSheet('')} busy={act.busy} error={act.error} onSubmit={(reason) => go(sheet, { reason })} />
    </Screen>
  );
}
export default gated(AdminSeller);

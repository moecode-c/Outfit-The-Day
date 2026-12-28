import { tx } from '@otd/shared';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api, put } from '@/lib/api';
import { useAction, useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { gated } from '@/panel/gate';
import { egpInput, fromEgp } from '@/panel/kit';
import { Button, Check, ErrorText, Field, Input, Screen, Section, Select, toast } from '@/ui';

const INTS = ['invoiceDueDays', 'overdueWarningDays', 'overdueSuspendDays', 'returnWindowDays', 'sellerReturnResponseDays', 'instapayProofHours', 'codMaxFailures'] as const;

function AdminSettings() {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const locale = useLocale();
  const q = useLoad<any>(() => api('/admin/settings'), [], { focus: false }); // coming back must not undo what was typed
  const cats = useLoad<any[]>(() => api('/categories'), []); // public list: a settings-only admin may not read /admin/categories
  const [f, setF] = useState<any>(null);
  const { busy, error, run } = useAction();
  const data = q.data;
  useEffect(() => {
    if (!data) return;
    setF({
      ...data,
      commissionRate: String(data.commissionRate ?? ''),
      ...Object.fromEntries(INTS.map((k) => [k, String(data[k] ?? '')])),
      codMaxOrder: egpInput(data.codMaxOrder), defaultShippingFee: egpInput(data.defaultShippingFee), platformInstapay: data.platformInstapay ?? '',
      tickerEn: (data.home?.tickerEn ?? []).join('\n'), tickerAr: (data.home?.tickerAr ?? []).join('\n'), featuredCategories: (data.home?.featuredCategories ?? []).map(String),
    });
  }, [data]);
  const set = (p: any) => setF((x: any) => ({ ...x, ...p }));
  const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);
  const int = (k: (typeof INTS)[number]) => <Input label={t(k)} number dir="ltr" value={f[k]} onChangeText={(v) => set({ [k]: v })} />;
  const save = () =>
    run(async () => {
      await put('/admin/settings', {
        commissionRate: Number(f.commissionRate), billingCycle: f.billingCycle, ...Object.fromEntries(INTS.map((k) => [k, Number(f[k])])),
        codMaxOrder: fromEgp(f.codMaxOrder) ?? 0, defaultShippingFee: fromEgp(f.defaultShippingFee) ?? 0, productModeration: f.productModeration, platformInstapay: f.platformInstapay,
        home: { featuredCategories: f.featuredCategories, tickerEn: lines(f.tickerEn), tickerAr: lines(f.tickerAr) },
      });
      toast(t('settingsSaved'));
    });
  return (
    <Screen load={q} large={t('settings')} fallback="/admin/more" footer={f && <View style={{ gap: 10 }}><ErrorText error={error} /><Button size="lg" full loading={busy} disabled={f.commissionRate === ''} onPress={() => void save()} testID="save-settings">{tc('save')}</Button></View>}>
      {f && (
        <>
          <Section title={t('finance')} style={{ marginTop: 0 }}>
            <View style={{ gap: 24 }}>
              <Input label={t('commissionRate')} number="decimal" dir="ltr" value={f.commissionRate} onChangeText={(commissionRate) => set({ commissionRate })} />
              <Select label={t('billingCycle')} value={f.billingCycle} onChange={(billingCycle) => set({ billingCycle })} options={[{ value: 'WEEKLY', label: t('weekly') }, { value: 'MONTHLY', label: t('monthly') }]} />
              <Input label={t('platformInstapay')} dir="ltr" autoCapitalize="none" autoCorrect={false} value={f.platformInstapay} onChangeText={(platformInstapay) => set({ platformInstapay })} />
              {int('invoiceDueDays')}
              {int('overdueWarningDays')}
              {int('overdueSuspendDays')}
            </View>
          </Section>
          <Section title={t('orders')}>
            <View style={{ gap: 24 }}>
              {int('returnWindowDays')}
              {int('sellerReturnResponseDays')}
              {int('instapayProofHours')}
              <Input label={t('codMaxOrder')} number="decimal" dir="ltr" value={f.codMaxOrder} onChangeText={(codMaxOrder) => set({ codMaxOrder })} />
              {int('codMaxFailures')}
              <Input label={t('fee')} number="decimal" dir="ltr" value={f.defaultShippingFee} onChangeText={(defaultShippingFee) => set({ defaultShippingFee })} />
              <Select label={t('productModeration')} value={f.productModeration} onChange={(productModeration) => set({ productModeration })} options={[{ value: 'ALL', label: t('moderationAll') }, { value: 'OFF', label: t('moderationOff') }]} />
            </View>
          </Section>
          <Section title={t('content')}>
            <View style={{ gap: 24 }}>
              <Input label={`${t('ticker')} · EN`} dir="ltr" multiline value={f.tickerEn} onChangeText={(tickerEn) => set({ tickerEn })} />
              <Input label={`${t('ticker')} · ع`} dir="rtl" multiline value={f.tickerAr} onChangeText={(tickerAr) => set({ tickerAr })} />
              <Field label={`${t('featured')} · ${t('categories')}`}>
                <View>{(cats.data ?? []).filter((c) => !c.parent).map((c) => <Check key={c._id} label={tx(c.name, locale)} checked={f.featuredCategories.includes(c._id)} onChange={(v) => set({ featuredCategories: v ? [...f.featuredCategories, c._id] : f.featuredCategories.filter((x: string) => x !== c._id) })} />)}</View>
              </Field>
            </View>
          </Section>
        </>
      )}
    </Screen>
  );
}
export default gated(AdminSettings);

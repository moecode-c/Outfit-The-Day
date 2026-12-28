import { tx } from '@otd/shared';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api, patch } from '@/lib/api';
import { useAction, useLoad, useUploading } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useAuth } from '@/lib/store';
import { egpInput, fromEgp } from '@/panel/kit';
import { useGovernorates } from '@/shop/data';
import { Button, Card, ErrorText, Field, I18nInput, Icon, ImagesInput, Input, Screen, Section, Select, T, Tap, TextLink, toast } from '@/ui';

export default function StoreSettings() {
  const t = useTranslations('seller');
  const ta = useTranslations('auth');
  const tp = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const { reload: reloadMe } = useAuth();
  const govs = useGovernorates();
  const q = useLoad<any>(() => api('/sellers/me'), [], { focus: false }); // coming back must not undo what was typed
  const s = q.data;
  const [f, setF] = useState<any>(null);
  const { busy, error, run } = useAction();
  const uploading = useUploading();
  useEffect(() => {
    if (!s) return;
    setF({
      storeName: s.storeName, description: s.description ?? { en: '', ar: '' }, returnPolicy: s.returnPolicy ?? { en: '', ar: '' },
      logo: s.logo ? [s.logo] : [], banner: s.banner ? [s.banner] : [],
      phone: s.phone ?? '', email: s.email ?? '', instapayHandle: s.instapayHandle ?? '',
      flatFee: egpInput(s.shipping?.flatFee), freeAbove: egpInput(s.shipping?.freeAbove),
      zones: (s.shipping?.perGovernorate ?? []).map((z: any) => ({ governorate: String(z.governorate), fee: egpInput(z.fee), etaDays: z.etaDays == null ? '' : String(z.etaDays) })),
    });
  }, [s]);
  const set = (p: any) => setF((x: any) => ({ ...x, ...p }));
  const zone = (i: number, p: any) => setF((x: any) => ({ ...x, zones: x.zones.map((z: any, k: number) => (k === i ? { ...z, ...p } : z)) }));
  const save = () =>
    run(async () => {
      await patch('/sellers/me', {
        storeName: f.storeName, description: f.description, returnPolicy: f.returnPolicy, logo: f.logo[0] ?? '', banner: f.banner[0] ?? '',
        phone: f.phone, email: f.email.trim(), instapayHandle: f.instapayHandle.trim(),
        shipping: {
          flatFee: fromEgp(f.flatFee), freeAbove: fromEgp(f.freeAbove),
          perGovernorate: f.zones.filter((z: any) => z.governorate && z.fee !== '').map((z: any) => ({ governorate: z.governorate, fee: fromEgp(z.fee), etaDays: z.etaDays === '' ? undefined : Number(z.etaDays) })),
        },
      });
      await reloadMe();
      toast(tc('done'));
    });
  return (
    <Screen load={q} large={t('store')} fallback="/seller/more" footer={f && <View style={{ gap: 10 }}><ErrorText error={error} /><Button size="lg" full loading={busy} disabled={uploading || !f.storeName.en?.trim() || !f.phone || !f.email || !f.instapayHandle} onPress={() => void save()} testID="save-store">{tc('save')}</Button></View>}>
      {f && (
        <>
          <View style={{ gap: 26 }}>
            <I18nInput label={t('storeName')} value={f.storeName} onChange={(storeName) => set({ storeName })} required />
            <Field label={t('logo')}><ImagesInput value={f.logo} onChange={(logo) => set({ logo })} max={1} /></Field>
            <Field label={t('banner')}><ImagesInput value={f.banner} onChange={(banner) => set({ banner })} max={1} /></Field>
            <I18nInput label={t('description')} value={f.description} onChange={(description) => set({ description })} textarea />
            <I18nInput label={t('returnPolicy')} value={f.returnPolicy} onChange={(returnPolicy) => set({ returnPolicy })} textarea />
            <Input label={ta('phone')} dir="ltr" number keyboardType="phone-pad" value={f.phone} onChangeText={(phone) => set({ phone })} />
            <Input label={ta('email')} dir="ltr" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" value={f.email} onChangeText={(email) => set({ email })} />
            <Input label="InstaPay" dir="ltr" autoCapitalize="none" autoCorrect={false} value={f.instapayHandle} onChangeText={(instapayHandle) => set({ instapayHandle })} />
          </View>
          <Section title={t('shipping')}>
            <View style={{ gap: 24 }}>
              <Input label={t('flatFee')} number="decimal" dir="ltr" value={f.flatFee} onChangeText={(flatFee) => set({ flatFee })} />
              <Input label={t('freeAbove')} number="decimal" dir="ltr" value={f.freeAbove} onChangeText={(freeAbove) => set({ freeAbove })} />
              <Field label={t('perGov')}>
                <View style={{ gap: 12 }}>
                  {f.zones.map((z: any, i: number) => (
                    <Card key={i}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <View style={{ flex: 1 }}><Select value={z.governorate} onChange={(governorate) => zone(i, { governorate })} placeholder={tp('governorate')} label={tp('governorate')} options={govs.map((g) => ({ value: g._id, label: tx(g.name, locale) }))} /></View>
                        <Tap onPress={() => set({ zones: f.zones.filter((_: any, k: number) => k !== i) })} hitSlop={12} accessibilityLabel={tc('remove')}><Icon name="close" size={17} /></Tap>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 16 }}>
                        <View style={{ flex: 1 }}><Input label="EGP" number="decimal" dir="ltr" value={z.fee} onChangeText={(fee) => zone(i, { fee })} /></View>
                        <View style={{ flex: 1 }}><Input label={t('eta')} number dir="ltr" value={z.etaDays} onChangeText={(etaDays) => zone(i, { etaDays })} /></View>
                      </View>
                    </Card>
                  ))}
                  {!f.zones.length && <T size={13.5} tone="muted">—</T>}
                  <TextLink onPress={() => set({ zones: [...f.zones, { governorate: '', fee: '', etaDays: '' }] })}>{`+ ${t('addZone')}`}</TextLink>
                </View>
              </Field>
            </View>
          </Section>
        </>
      )}
    </Screen>
  );
}

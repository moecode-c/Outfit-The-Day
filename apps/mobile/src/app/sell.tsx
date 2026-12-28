import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post } from '@/lib/api';
import { useAction, useLoad, useUploading } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { useAuth } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { Button, Display, ErrorText, Failed, Field, FileInput, hair, I18nInput, Input, Label, Notice, PageTitle, Screen, Spinner, T, TextLink } from '@/ui';

export default function Sell() {
  const t = useTranslations('sell');
  const ta = useTranslations('auth');
  const c = useColors();
  const router = useRouter();
  const { me, loading } = useAuth();
  const app = useLoad<any>(async () => (me ? ((await api('/sellers/me')) ?? {}) : {}), [me?.id]);
  const s = app.data;
  return (
    <Screen title={t('title')} large={<PageTitle sub={<T tone="muted" size={16} style={{ marginTop: 10 }}>{t('intro')}</T>}>{t('title')}</PageTitle>}>
      <View style={{ marginBottom: 40 }}>
        {[1, 2, 3].map((n) => (
          <View key={n} style={{ flexDirection: 'row', gap: 22, paddingVertical: 20, borderTopWidth: hair, borderColor: c.line }}>
            <Display size={38} tone="subtle" style={{ width: 56 }}>{`0${n}`}</Display>
            <View style={{ flex: 1, gap: 5 }}><Label>{t(`how${n}`)}</Label><T size={14} tone="muted">{t(`how${n}t`)}</T></View>
          </View>
        ))}
      </View>
      {loading || (app.loading && !s) ? <Spinner /> : !me ? (
        <View style={{ gap: 18 }}>
          <Notice>{t('signInFirst')}</Notice>
          <Button size="lg" full onPress={() => router.push('/register?next=/sell')}>{ta('register')}</Button>
          <Button size="lg" full variant="outline" onPress={() => router.push('/login?next=/sell')}>{ta('signIn')}</Button>
        </View>
      ) : !s ? <Failed error={app.error} onRetry={app.retry} />
      : s.status === 'PENDING' ? <Notice>{t('pending')}</Notice>
      : s.status === 'APPROVED' || s.status === 'SUSPENDED' ? (
        <View style={{ gap: 18 }}>
          <Notice tone={s.status === 'SUSPENDED' ? 'danger' : 'default'}>{s.status === 'SUSPENDED' ? t('suspended', { reason: s.statusReason ?? '' }) : t('approved')}</Notice>
          <Button size="lg" full onPress={() => router.push('/seller')}>{t('goHub')}</Button>
        </View>
      ) : <Application rejected={s.status === 'REJECTED' ? (s.statusReason ?? '') : null} onDone={app.reload} />}
    </Screen>
  );
}

function Application({ rejected, onDone }: { rejected: string | null; onDone: () => Promise<void> }) {
  const t = useTranslations('sell');
  const ta = useTranslations('auth');
  const tc = useTranslations('common');
  const tf = useTranslations('footer');
  const router = useRouter();
  const { reload } = useAuth();
  const uploading = useUploading();
  const { busy, error, run } = useAction();
  const [f, setF] = useState({ storeName: { en: '', ar: '' }, ownerName: '', phone: '', email: '', businessAddress: '', nationalIdFile: '', commercialRegisterFile: '', taxNumber: '', instapayHandle: '', description: { en: '', ar: '' } });
  const set = (k: keyof typeof f) => (v: any) => setF((x) => ({ ...x, [k]: v }));
  const ready = f.storeName.en.trim() && f.ownerName.trim() && f.phone && f.email.includes('@') && f.businessAddress.trim() && f.instapayHandle.trim() && f.nationalIdFile;
  const submit = () =>
    run(async () => {
      const body: any = { ...f, email: f.email.trim() };
      if (!body.commercialRegisterFile) delete body.commercialRegisterFile;
      if (!body.taxNumber) delete body.taxNumber;
      await post('/sellers/apply', body);
      await onDone();
      await reload();
    });
  return (
    <View style={{ gap: 26 }}>
      <Display size={32}>{t('form')}</Display>
      {rejected !== null && <Notice tone="danger">{t('rejected', { reason: rejected })}</Notice>}
      <I18nInput label={t('storeName')} value={f.storeName} onChange={set('storeName')} required />
      <Input label={t('ownerName')} value={f.ownerName} onChangeText={set('ownerName')} />
      <Input label={ta('phone')} dir="ltr" number keyboardType="phone-pad" placeholder="01xxxxxxxxx" value={f.phone} onChangeText={set('phone')} />
      <Input label={ta('email')} dir="ltr" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" value={f.email} onChangeText={set('email')} />
      <Input label={`${t('taxNumber')} (${tc('optional')})`} dir="ltr" value={f.taxNumber} onChangeText={set('taxNumber')} />
      <Input label={t('businessAddress')} value={f.businessAddress} onChangeText={set('businessAddress')} />
      <Input label={t('instapay')} dir="ltr" autoCapitalize="none" autoCorrect={false} placeholder="name@instapay" value={f.instapayHandle} onChangeText={set('instapayHandle')} />
      <Field label={`${t('nationalId')} *`}><FileInput value={f.nationalIdFile} onChange={set('nationalIdFile')} /></Field>
      <Field label={`${t('commercialRegister')} (${tc('optional')})`}><FileInput value={f.commercialRegisterFile} onChange={set('commercialRegisterFile')} /></Field>
      <I18nInput label={t('description')} value={f.description} onChange={set('description')} textarea />
      <View style={{ gap: 8 }}>
        <T size={13.5} tone="muted">{t('agree')}</T>
        <TextLink tone="muted" onPress={() => router.push('/pages/seller-agreement')}>{tf('sellerAgreement')}</TextLink>
      </View>
      <ErrorText error={error} />
      <Button size="lg" full loading={busy} disabled={!ready || uploading} onPress={() => void submit()}>{t('submit')}</Button>
    </View>
  );
}

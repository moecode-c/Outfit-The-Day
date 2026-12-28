import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { del, patch, post } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useLocale, useSetLocale, useTranslations } from '@/lib/i18n';
import { useAuth } from '@/lib/store';
import { markLeaving } from '@/shop/auth';
import { Button, ErrorText, Input, PasswordInput, Screen, Section, Select, Sheet, T, TextLink, toast } from '@/ui';

export default function Profile() {
  const t = useTranslations('account');
  const ta = useTranslations('auth');
  const tc = useTranslations('common');
  const tp = useTranslations('app');
  const { me, reload } = useAuth();
  const shown = useLocale();
  const setLocale = useSetLocale();
  const [f, setF] = useState({ name: me?.name ?? '', phone: me?.phone ?? '', locale: (me?.locale || 'en') as 'en' | 'ar' });
  const [pw, setPw] = useState({ current: '', next: '' });
  const [deleting, setDeleting] = useState(false);
  const save = useAction();
  const change = useAction();
  useEffect(() => {
    if (me) setF({ name: me.name, phone: me.phone ?? '', locale: (me.locale || 'en') as 'en' | 'ar' });
  }, [me]);
  return (
    <Screen large={t('profile')} fallback="/account">
      <View style={{ gap: 24 }}>
        <Input label={ta('email')} dir="ltr" value={me?.email ?? ''} editable={false} />
        <Input label={ta('name')} value={f.name} onChangeText={(name) => setF({ ...f, name })} testID="profile-name" />
        <Input label={ta('phone')} dir="ltr" number keyboardType="phone-pad" value={f.phone} onChangeText={(phone) => setF({ ...f, phone })} />
        <Select label={t('language')} hint={tp('languageNote')} value={f.locale} onChange={(locale) => setF({ ...f, locale })} options={[{ value: 'en', label: 'English' }, { value: 'ar', label: 'العربية' }]} />
        <ErrorText error={save.error} />
        <Button full loading={save.busy} disabled={f.name.trim().length < 2} testID="profile-save" onPress={() => void save.run(async () => {
          await patch('/account/profile', { name: f.name.trim(), phone: f.phone || undefined, locale: f.locale });
          await reload();
          toast(t('saved'));
          if (f.locale !== shown) await setLocale(f.locale);
        })}>{tc('save')}</Button>
      </View>
      <Section title={t('changePassword')} style={{ marginTop: 52 }}>
        <View style={{ gap: 24 }}>
          <PasswordInput label={t('currentPassword')} value={pw.current} onChangeText={(current) => setPw({ ...pw, current })} autoComplete="current-password" />
          <PasswordInput label={ta('newPassword')} hint={ta('passwordHint')} value={pw.next} onChangeText={(next) => setPw({ ...pw, next })} autoComplete="new-password" />
          <ErrorText error={change.error} />
          <Button full variant="outline" loading={change.busy} disabled={!pw.current || pw.next.length < 8} onPress={() => void change.run(async () => { await post('/auth/change-password', pw); setPw({ current: '', next: '' }); toast(t('saved')); })}>{t('changePassword')}</Button>
        </View>
      </Section>
      {me?.role === 'CUSTOMER' && <View style={{ marginTop: 52, alignItems: 'center' }}><TextLink tone="danger" onPress={() => setDeleting(true)} testID="delete-account">{t('deleteAccount')}</TextLink></View>}
      {deleting && <DeleteSheet onClose={() => setDeleting(false)} />}
    </Screen>
  );
}

function DeleteSheet({ onClose }: { onClose: () => void }) {
  const t = useTranslations('account');
  const { forget } = useAuth();
  const router = useRouter();
  const [password, setPassword] = useState('');
  const { busy, error, run } = useAction();
  return (
    <Sheet open onClose={onClose} title={t('deleteTitle')} footer={<Button full variant="danger" loading={busy} disabled={!password} testID="delete-confirm" onPress={() => void run(async () => {
      await del('/account', { password });
      markLeaving();
      onClose();
      forget();
      if (router.canDismiss()) router.dismissAll();
      router.navigate('/');
      setTimeout(() => toast(t('deleted')), 500);
    })}>{t('deleteAccount')}</Button>}>
      <View style={{ gap: 22, paddingBottom: 22 }}>
        <T tone="muted">{t('deleteText')}</T>
        <PasswordInput label={t('deleteConfirm')} value={password} onChangeText={setPassword} autoComplete="current-password" testID="delete-password" />
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}

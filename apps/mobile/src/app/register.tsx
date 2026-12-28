import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { post } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { safeNext } from '@/lib/links';
import { useAuth } from '@/lib/store';
import { AuthScreen } from '@/shop/auth';
import { Button, ErrorText, Input, PasswordInput, T, TextLink } from '@/ui';
import { useEnter } from './login';

export default function Register() {
  const t = useTranslations('auth');
  const locale = useLocale();
  const { reload } = useAuth();
  const router = useRouter();
  const enter = useEnter();
  const next = safeNext(useLocalSearchParams().next);
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const { busy, error, run } = useAction();
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));
  const ready = f.name.trim().length > 1 && f.email.includes('@') && f.phone.length > 9 && f.password.length >= 8;
  const submit = () =>
    run(async () => {
      if (!ready) return;
      await post('/auth/register', { ...f, name: f.name.trim(), email: f.email.trim(), locale });
      if (!(await reload())) throw new Error('Failed to fetch');
      enter(next ?? '/account');
    });
  return (
    <AuthScreen title={t('registerTitle')}>
      <View style={{ gap: 26 }}>
        <Input label={t('name')} value={f.name} onChangeText={set('name')} autoComplete="name" textContentType="name" testID="name" />
        <Input label={t('email')} dir="ltr" value={f.email} onChangeText={set('email')} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" testID="email" />
        <Input label={t('phone')} dir="ltr" number value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" placeholder="01xxxxxxxxx" autoComplete="tel" textContentType="telephoneNumber" testID="phone" />
        <PasswordInput label={t('password')} hint={t('passwordHint')} value={f.password} onChangeText={set('password')} autoComplete="new-password" textContentType="newPassword" onSubmitEditing={() => void submit()} testID="password" />
        <ErrorText error={error} />
        <Button size="lg" full loading={busy} disabled={!ready} onPress={() => void submit()} testID="register">{t('register')}</Button>
        <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12 }}>
          <T size={14} tone="muted">{t('haveAccount')}</T>
          <TextLink onPress={() => router.replace(`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`)}>{t('signIn')}</TextLink>
        </View>
      </View>
    </AuthScreen>
  );
}

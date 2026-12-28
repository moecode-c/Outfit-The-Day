import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';
import { post } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { safeNext } from '@/lib/links';
import { type Me, useAuth } from '@/lib/store';
import { AuthScreen } from '@/shop/auth';
import { Button, ErrorText, Input, PasswordInput, TextLink } from '@/ui';

export const homeFor = (me: Me | null) => (me?.role === 'ADMIN' ? '/admin' : me?.role === 'SELLER' ? '/seller' : '/account');

/** Leaves the sign-in pages behind, so "back" never returns to them. */
export function useEnter() {
  const router = useRouter();
  return (to: string) => {
    Keyboard.dismiss(); // or Android hands the focus to the next screen's first field
    if (router.canDismiss()) router.dismissAll();
    if (to === '/account' || to === '/') router.navigate(to as never);
    else router.push(to as never);
  };
}

export default function Login() {
  const t = useTranslations('auth');
  const { reload } = useAuth();
  const router = useRouter();
  const enter = useEnter();
  const next = safeNext(useLocalSearchParams().next);
  const [identifier, setId] = useState('');
  const [password, setPw] = useState('');
  const { busy, error, run } = useAction();
  const pw = useRef<any>(null);
  const submit = () =>
    run(async () => {
      if (!identifier.trim() || !password) return;
      await post('/auth/login', { identifier: identifier.trim(), password });
      const me = await reload();
      if (!me) throw new Error('Failed to fetch');
      enter(next ?? homeFor(me));
    });
  return (
    <AuthScreen title={t('signInTitle')}>
      <View style={{ gap: 26 }}>
        <Input label={t('identifier')} dir="ltr" value={identifier} onChangeText={setId} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="username" textContentType="username" returnKeyType="next" onSubmitEditing={() => pw.current?.focus()} testID="identifier" />
        <PasswordInput label={t('password')} value={password} onChangeText={setPw} autoComplete="current-password" textContentType="password" returnKeyType="go" onSubmitEditing={() => void submit()} testID="password" />
        <ErrorText error={error} />
        <Button size="lg" full loading={busy} disabled={!identifier.trim() || !password} onPress={() => void submit()} testID="sign-in">{t('signIn')}</Button>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 18 }}>
          <TextLink tone="muted" onPress={() => router.push('/forgot')}>{t('forgot')}</TextLink>
          <TextLink onPress={() => router.replace(`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`)}>{t('register')}</TextLink>
        </View>
      </View>
    </AuthScreen>
  );
}

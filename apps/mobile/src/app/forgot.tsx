import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { post } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { AuthScreen } from '@/shop/auth';
import { Button, ErrorText, Input, Notice, T, TextLink } from '@/ui';

export default function Forgot() {
  const t = useTranslations('auth');
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { busy, error, run } = useAction();
  const submit = () =>
    run(async () => {
      const value = email.trim();
      if (!value) return;
      await post('/auth/forgot', { email: value });
      setSentTo(value);
    });
  const toLogin = () => (router.canGoBack() ? router.back() : router.replace('/login'));
  return (
    <AuthScreen title={t('forgotTitle')}>
      {sentTo ? (
        <View style={{ gap: 22 }}>
          <Notice>{t('linkSent', { email: sentTo })}</Notice>
          <T size={14} tone="muted">{t('checkSpam')}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 8 }}>
            <TextLink onPress={toLogin}>{t('backToSignIn')}</TextLink>
            <TextLink tone="muted" onPress={() => setSentTo(null)}>{t('tryAgain')}</TextLink>
          </View>
        </View>
      ) : (
        <View style={{ gap: 26 }}>
          <T tone="muted">{t('forgotText')}</T>
          <Input label={t('email')} dir="ltr" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" returnKeyType="send" onSubmitEditing={() => void submit()} testID="email" />
          <ErrorText error={error} />
          <Button size="lg" full loading={busy} disabled={!email.includes('@')} onPress={() => void submit()}>{t('sendLink')}</Button>
          <TextLink tone="muted" onPress={toLogin}>{t('backToSignIn')}</TextLink>
        </View>
      )}
    </AuthScreen>
  );
}

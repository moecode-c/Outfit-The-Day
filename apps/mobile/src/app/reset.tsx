import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { post } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { AuthScreen } from '@/shop/auth';
import { Button, ErrorText, Notice, PasswordInput, Spinner, T, TextLink } from '@/ui';

export default function Reset() {
  const t = useTranslations('auth');
  const router = useRouter();
  const raw = useLocalSearchParams().token;
  const token = typeof raw === 'string' ? raw : '';
  const [state, setState] = useState<'checking' | 'invalid' | 'ready' | 'done'>(token ? 'checking' : 'invalid');
  const [password, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const { busy, error, run } = useAction();
  useEffect(() => {
    if (!token) return setState('invalid');
    let live = true;
    setState('checking');
    post<{ valid: boolean }>('/auth/reset/check', { token })
      .then((r) => live && setState(r.valid ? 'ready' : 'invalid'))
      .catch(() => live && setState('ready')); // no connection for a moment: saving will report the real problem
    return () => {
      live = false;
    };
  }, [token]);
  const submit = () => {
    if (password !== confirm) return setMismatch(true);
    setMismatch(false);
    void run(async () => {
      await post('/auth/reset', { token, password });
      setState('done');
    });
  };
  return (
    <AuthScreen title={t('resetTitle')}>
      {state === 'checking' && <View style={{ flexDirection: 'row', gap: 12 }}><Spinner /><T tone="muted">{t('resetChecking')}</T></View>}
      {state === 'invalid' && <View style={{ gap: 22 }}><Notice tone="danger">{t('resetInvalid')}</Notice><TextLink onPress={() => router.replace('/forgot')}>{t('requestNewLink')}</TextLink></View>}
      {state === 'done' && <View style={{ gap: 22 }}><Notice>{t('resetDone')}</Notice><Button size="lg" full onPress={() => router.replace('/login')}>{t('signIn')}</Button></View>}
      {state === 'ready' && (
        <View style={{ gap: 26 }}>
          <PasswordInput label={t('newPassword')} hint={t('passwordHint')} value={password} onChangeText={setPw} autoComplete="new-password" />
          <PasswordInput label={t('confirmPassword')} value={confirm} onChangeText={(v) => { setConfirm(v); setMismatch(false); }} autoComplete="new-password" error={mismatch ? t('passwordsDontMatch') : null} />
          <ErrorText error={error} />
          <Button size="lg" full loading={busy} disabled={password.length < 8 || !confirm} onPress={submit}>{t('resetTitle')}</Button>
          {!!error && <TextLink tone="muted" onPress={() => router.replace('/forgot')}>{t('requestNewLink')}</TextLink>}
        </View>
      )}
    </AuthScreen>
  );
}

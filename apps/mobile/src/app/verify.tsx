import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { post } from '@/lib/api';
import { useTranslations } from '@/lib/i18n';
import { useAuth } from '@/lib/store';
import { AuthScreen } from '@/shop/auth';
import { Notice, Spinner, TextLink } from '@/ui';

export default function Verify() {
  const t = useTranslations('auth');
  const tn = useTranslations('nav');
  const raw = useLocalSearchParams().token;
  const token = typeof raw === 'string' ? raw : '';
  const { me, reload } = useAuth();
  const router = useRouter();
  const [state, setState] = useState<'loading' | 'ok' | 'fail'>('loading');
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return; // the link works once
    started.current = true;
    post('/auth/verify', { token })
      .then(() => {
        setState('ok');
        if (me) void reload();
      })
      .catch(() => setState('fail'));
  }, [token, me, reload]);
  return (
    <AuthScreen title={t('verifyTitle')}>
      {state === 'loading' ? <Spinner /> : (
        <View style={{ gap: 24 }}>
          <Notice tone={state === 'fail' ? 'danger' : 'default'}>{state === 'ok' ? t('verified') : t('verifyFailed')}</Notice>
          <TextLink onPress={() => router.navigate('/account')}>{tn('account')}</TextLink>
        </View>
      )}
    </AuthScreen>
  );
}

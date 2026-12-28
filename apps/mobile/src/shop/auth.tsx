import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { type Me, useAuth } from '@/lib/store';
import { Display, Empty, Screen } from '@/ui';
import { useTranslations } from '@/lib/i18n';

/** The quiet page around every sign-in form. */
export function AuthScreen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Screen title="OTD" fallback="/account">
      <View style={{ paddingTop: 18, gap: 34 }}>
        <Display size={44} accessibilityRole="header">{title}</Display>
        {children}
      </View>
    </Screen>
  );
}

/** Set while signing out: the page then leaves for home, not for the sign-in form. */
let leaving = 0;
export const markLeaving = () => {
  leaving = Date.now();
};
/** Only for the pages open at that moment: one opened later, such as the checkout, asks to sign in as usual. */
const isLeaving = () => Date.now() - leaving < 1500;

/**
 * Pages that need an account. Someone signed out is sent to sign in and comes back afterwards;
 * someone without the right role is told so.
 */
export function useGuard(path: string, allow?: (me: Me) => boolean) {
  const { me, loading } = useAuth();
  const router = useRouter();
  const signedOut = !loading && !me;
  useEffect(() => {
    if (!signedOut) return;
    router.replace((isLeaving() ? '/' : `/login?next=${encodeURIComponent(path)}`) as never);
  }, [signedOut, me, path, router]);
  return { me, state: me ? (!allow || allow(me) ? ('ok' as const) : ('denied' as const)) : ('wait' as const) };
}

export function Guarded({ path, allow, children }: { path: string; allow?: (me: Me) => boolean; children: React.ReactNode }) {
  const { state } = useGuard(path, allow);
  const t = useTranslations('app');
  if (state === 'ok') return <>{children}</>;
  return <Screen title="OTD">{state === 'denied' && <Empty icon="close">{t('noAccess')}</Empty>}</Screen>;
}

import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post } from '@/lib/api';
import { useAttempt, useLoad } from '@/lib/hooks';
import { useLocale, useSetLocale, useTranslations } from '@/lib/i18n';
import { useAuth } from '@/lib/store';
import { type Mode, useColors, useTheme } from '@/lib/theme';
import { markLeaving } from '@/shop/auth';
import { Button, Icon, IconButton, Label, MenuRow, OptionSheet, PageTitle, Screen, Section, T, Tap, TextLink } from '@/ui';

export default function Account() {
  const t = useTranslations();
  const { me, logout } = useAuth();
  const router = useRouter();
  const c = useColors();
  const unread = useLoad<number>(async () => (me ? (await api('/notifications')).unread : 0), [me?.id]);
  const out = async () => {
    await logout(markLeaving);
    router.navigate('/');
  };
  return (
    <Screen
      back={false}
      title={t('account.title')}
      large={me ? <PageTitle sub={<T tone="muted" size={14}>{me.email}</T>}>{t('account.hello', { name: me.name.split(' ')[0] })}</PageTitle> : <PageTitle>{t('app.welcome')}</PageTitle>}
      right={me ? <IconButton name="bell" label={t('account.notifications')} badge={unread.data ?? 0} onPress={() => router.push('/account/notifications')} testID="bell" /> : undefined}
    >
      {!me ? (
        <View style={{ gap: 12 }}>
          <T tone="muted" style={{ marginBottom: 10 }}>{t('app.guestText')}</T>
          <Button size="lg" full onPress={() => router.push('/login')} testID="go-login">{t('auth.signIn')}</Button>
          <Button size="lg" full variant="outline" onPress={() => router.push('/register')}>{t('auth.register')}</Button>
        </View>
      ) : (
        <View>
          {!me.emailVerifiedAt && <VerifyBanner />}
          {(me.role === 'SELLER' || me.role === 'ADMIN') && (
            <Tap onPress={() => router.push(me.role === 'ADMIN' ? '/admin' : '/seller')} testID="open-panel" style={{ backgroundColor: c.ink, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 14 }}>
              <Icon name={me.role === 'ADMIN' ? 'grid' : 'store'} color={c.canvas} />
              <Label tone="canvas" size={12} style={{ flex: 1 }}>{me.role === 'ADMIN' ? t('nav.adminPanel') : t('nav.sellerHub')}</Label>
              <Icon name="arrow" color={c.canvas} size={20} />
            </Tap>
          )}
          <MenuRow icon="box" label={t('account.orders')} onPress={() => router.push('/account/orders')} testID="menu-orders" />
          <MenuRow icon="undo" label={t('account.returns')} onPress={() => router.push('/account/returns')} />
          <MenuRow icon="heart" label={t('account.wishlist')} onPress={() => router.push('/account/wishlist')} />
          <MenuRow icon="pin" label={t('account.addresses')} onPress={() => router.push('/account/addresses')} />
          <MenuRow icon="bell" label={t('account.notifications')} badge={unread.data ?? 0} onPress={() => router.push('/account/notifications')} />
          <MenuRow icon="user" label={t('account.profile')} onPress={() => router.push('/account/profile')} testID="menu-profile" />
        </View>
      )}
      <Preferences />
      <Section title={t('app.help')} style={{ marginTop: 40 }}>
        <View style={{ marginTop: -14 }}>
          <MenuRow label={t('footer.faq')} onPress={() => router.push('/pages/faq')} />
          <MenuRow label={t('footer.returns')} onPress={() => router.push('/pages/returns')} />
          <MenuRow label={t('footer.contact')} onPress={() => router.push('/pages/contact')} />
          <MenuRow label={t('footer.about')} onPress={() => router.push('/pages/about')} />
          <MenuRow label={t('nav.sell')} onPress={() => router.push('/sell')} testID="menu-sell" />
          <MenuRow label={t('footer.terms')} onPress={() => router.push('/pages/terms')} />
          <MenuRow label={t('footer.privacy')} onPress={() => router.push('/pages/privacy')} />
          <MenuRow label={t('footer.sellerAgreement')} onPress={() => router.push('/pages/seller-agreement')} />
        </View>
      </Section>
      {me && <View style={{ marginTop: 32 }}><Button variant="outline" full onPress={() => void out()} testID="sign-out">{t('nav.signOut')}</Button></View>}
      <T size={12} tone="subtle" center style={{ marginTop: 36 }}>{t('footer.rights', { year: new Date().getFullYear() })} · {Constants.expoConfig?.version}</T>
    </Screen>
  );
}

function VerifyBanner() {
  const t = useTranslations('auth');
  const c = useColors();
  const attempt = useAttempt();
  const [sent, setSent] = useState(false);
  return (
    <View style={{ backgroundColor: c.wash, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 14 }}>
      <T size={13.5} style={{ flex: 1 }}>{t('verifyBanner')}</T>
      <TextLink tone={sent ? 'muted' : 'ink'} onPress={() => !sent && attempt(() => post('/auth/resend-verify').then(() => setSent(true)))}>{sent ? t('resent') : t('resend')}</TextLink>
    </View>
  );
}

function Preferences() {
  const t = useTranslations();
  const locale = useLocale();
  const setLocale = useSetLocale();
  const { mode, setMode } = useTheme();
  const [open, setOpen] = useState<'lang' | 'look' | null>(null);
  const modes: { value: Mode; label: string }[] = [
    { value: 'system', label: t('app.system') },
    { value: 'light', label: t('theme.light') },
    { value: 'dark', label: t('theme.dark') },
  ];
  // Each language in its own words: someone in the wrong one must be able to find their way out.
  const langs = [{ value: 'en' as const, label: 'English' }, { value: 'ar' as const, label: 'العربية' }];
  return (
    <Section title={t('app.preferences')} style={{ marginTop: 40 }}>
      <View style={{ marginTop: -14 }}>
        <MenuRow icon="globe" label={t('app.language')} right={<T tone="muted">{langs.find((x) => x.value === locale)?.label}</T>} onPress={() => setOpen('lang')} testID="pref-language" />
        <MenuRow icon="moon" label={t('app.appearance')} right={<T tone="muted">{modes.find((x) => x.value === mode)?.label}</T>} onPress={() => setOpen('look')} testID="pref-appearance" />
      </View>
      <OptionSheet open={open === 'lang'} onClose={() => setOpen(null)} title={t('app.language')} options={langs} value={locale} onChange={(v) => { setOpen(null); if (v !== locale) void setLocale(v); }} />
      <OptionSheet open={open === 'look'} onClose={() => setOpen(null)} title={t('app.appearance')} options={modes} value={mode} onChange={(v) => { setOpen(null); setMode(v); }} />
    </Section>
  );
}

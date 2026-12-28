import { date, tx } from '@otd/shared';
import { View } from 'react-native';
import { api, post } from '@/lib/api';
import { useAttempt, useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { open } from '@/lib/links';
import { useColors } from '@/lib/theme';
import { Empty, hair, Icon, Screen, T, Tap, TextLink } from '@/ui';

export default function Notifications() {
  const t = useTranslations('account');
  const locale = useLocale();
  const c = useColors();
  const attempt = useAttempt();
  const q = useLoad<{ items: any[]; unread: number }>(() => api('/notifications'), []);
  return (
    <Screen load={q} large={t('notifications')} fallback="/account">
      {q.data && !q.data.items.length && <Empty icon="bell">{t('noNotifications')}</Empty>}
      {!!q.data?.unread && <View style={{ marginTop: -8, marginBottom: 18 }}><TextLink onPress={() => attempt(async () => { await post('/notifications/read-all'); await q.reload(); })}>{t('markAllRead')}</TextLink></View>}
      {q.data?.items.map((n) => (
        <Tap key={n._id} scale={1} dim={0.6} style={{ flexDirection: 'row', gap: 14, paddingVertical: 17, borderTopWidth: hair, borderColor: c.line, alignItems: 'center' }}
          onPress={() => {
            if (!n.readAt) void post(`/notifications/${n._id}/read`).then(() => (n.link ? undefined : q.reload())).catch(() => {}); // the link opens either way
            open(n.link);
          }}
        >
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: n.readAt ? 'transparent' : c.ink }} />
          <View style={{ flex: 1, gap: 3 }}><T size={14.5} weight={n.readAt ? 400 : 600}>{tx(n.title, locale)}</T><T size={12.5} tone="muted">{date(n.createdAt, locale, true)}</T></View>
          {!!n.link && <Icon name="next" size={14} color={c.muted} />}
        </Tap>
      ))}
    </Screen>
  );
}

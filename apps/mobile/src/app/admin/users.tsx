import { date } from '@otd/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post, qs } from '@/lib/api';
import { useAttempt, usePages } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { gated } from '@/panel/gate';
import { ListPage, Row } from '@/panel/kit';
import { Badge, Card, confirm, T, TextLink, toast } from '@/ui';

function AdminUsers() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const attempt = useAttempt();
  const [role, setRole] = useState('CUSTOMER');
  const [q, setQ] = useState('');
  const list = usePages<any>((page) => api(`/admin/users${qs({ role, page, q })}`), [role, q]);
  const act = async (u: any, body: any) => { await post(`/admin/users/${u._id}/block`, body); toast(tc('done')); await list.reload(); };
  return (
    <ListPage
      title={t('users')} fallback="/admin/more" list={list} tab={role} onTab={setRole} q={q} onSearch={setQ} search={tc('search')}
      tabs={[{ value: 'CUSTOMER', label: t('customers') }, { value: 'SELLER', label: t('sellers') }, { value: 'ADMIN', label: t('admins') }, { value: '', label: tc('all') }]}
      row={(u) => (
        <Card>
          <Row><T weight={600} style={{ flex: 1 }}>{u.name}</T>{u.blockedAt && <Badge tone="danger">{ta('blocked')}</Badge>}</Row>
          <T size={13.5} tone="muted" selectable>{u.email}{u.emailVerifiedAt ? ' ✓' : ''}</T>
          <T size={13.5} tone="muted">{[u.phone, date(u.createdAt, locale)].filter(Boolean).join(' · ')}</T>
          {!!u.codFailures && <T size={13.5} tone="danger">{ta('codFailures', { n: u.codFailures })}</T>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 14, marginTop: 4 }}>
            <TextLink tone={u.blockedAt ? 'ink' : 'muted'} onPress={() => attempt(async () => { const word = u.blockedAt ? t('unblock') : t('block'); if (await confirm(`${word} ${u.name}?`, { yes: word, no: tc('cancel'), danger: !u.blockedAt })) await act(u, { blocked: !u.blockedAt }); })}>{u.blockedAt ? t('unblock') : t('block')}</TextLink>
            {!!u.codFailures && <TextLink onPress={() => attempt(() => act(u, { blocked: !!u.blockedAt, resetCod: true }))}>{t('resetCod')}</TextLink>}
          </View>
        </Card>
      )}
    />
  );
}
export default gated(AdminUsers);

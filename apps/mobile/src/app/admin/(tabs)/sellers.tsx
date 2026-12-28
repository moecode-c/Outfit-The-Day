import { date, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, qs } from '@/lib/api';
import { usePages } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { gated } from '@/panel/gate';
import { ListPage, Row, whole } from '@/panel/kit';
import { SellerStatus } from '@/shop/status';
import { Badge, Card, T } from '@/ui';

function AdminSellers() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const [status, setStatus] = useState('PENDING');
  const [q, setQ] = useState('');
  const list = usePages<any>(() => whole(api(`/admin/sellers${qs({ status, q })}`)), [status, q]);
  return (
    <ListPage
      title={t('sellers')} back={false} list={list} tab={status} onTab={setStatus} q={q} onSearch={setQ} search={tc('search')}
      tabs={[...['PENDING', 'APPROVED', 'SUSPENDED', 'REJECTED'].map((s) => ({ value: s, label: ta(`status.${s}`) })), { value: '', label: tc('all') }]}
      row={(s) => (
        <Card onPress={() => router.push(`/admin/sellers/${s._id}`)} testID="seller-row">
          <Row><T size={16} weight={600} style={{ flex: 1 }}>{tx(s.storeName, locale)}</T><View style={{ flexDirection: 'row', gap: 6 }}>{s.suspendedForOverdue && <Badge tone="danger">{ta('overdue')}</Badge>}<SellerStatus s={s.status} /></View></Row>
          <T size={13.5} tone="muted">{s.ownerName} · {date(s.createdAt, locale)}</T>
          <T size={13.5} tone="muted">{[s.email, s.phone].filter(Boolean).join(' · ')}</T>
        </Card>
      )}
    />
  );
}
export default gated(AdminSellers);

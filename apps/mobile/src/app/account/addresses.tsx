import { useState } from 'react';
import { View } from 'react-native';
import { api, del, put } from '@/lib/api';
import { useAttempt, useLoad } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { AddressSheet, AddressText } from '@/shop/address';
import { Badge, Button, Card, confirm, Empty, IconButton, ListSkeleton, Screen, TextLink, toast } from '@/ui';

export default function Addresses() {
  const t = useTranslations('account');
  const tc = useTranslations('common');
  const attempt = useAttempt();
  const q = useLoad<any[]>(() => api('/account/addresses'), []);
  const [editing, setEditing] = useState<any>(null);
  const makeDefault = async (a: any) => {
    const { label, fullName, phone, city, area, street, building, notes } = a;
    await put(`/account/addresses/${a._id}`, { label, fullName, phone, city, area, street, building, notes, governorate: a.governorate?._id ?? a.governorate, isDefault: true });
    await q.reload();
  };
  return (
    <Screen load={q} large={t('addresses')} skeleton={<ListSkeleton rows={3} />} fallback="/account" right={<IconButton name="plus" label={tc('add')} onPress={() => setEditing({})} testID="add-address" />}>
      {q.data && !q.data.length && <Empty icon="pin" action={<Button onPress={() => setEditing({})}>{tc('add')}</Button>}>{t('noAddresses')}</Empty>}
      <View style={{ gap: 12 }}>
        {q.data?.map((a) => (
          <Card key={a._id}>
            {a.isDefault && <Badge tone="solid">{t('default')}</Badge>}
            <AddressText a={a} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, marginTop: 8 }}>
              <TextLink onPress={() => setEditing(a)}>{tc('edit')}</TextLink>
              {!a.isDefault && <TextLink onPress={() => attempt(() => makeDefault(a))}>{t('makeDefault')}</TextLink>}
              <TextLink tone="muted" onPress={() => attempt(async () => { if (await confirm(`${tc('delete')}?`, { yes: tc('delete'), no: tc('cancel') })) { await del(`/account/addresses/${a._id}`); await q.reload(); } })}>{tc('delete')}</TextLink>
            </View>
          </Card>
        ))}
      </View>
      <AddressSheet open={!!editing} initial={editing?._id ? editing : undefined} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); toast(t('saved')); void q.reload(); }} />
    </Screen>
  );
}

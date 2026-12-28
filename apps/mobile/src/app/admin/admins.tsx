import { useState } from 'react';
import { View } from 'react-native';
import { api, patch, post } from '@/lib/api';
import { useAction, usePages } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { useAuth } from '@/lib/store';
import { gated } from '@/panel/gate';
import { ListPage } from '@/panel/kit';
import { Button, Card, Check, confirm, ErrorText, Field, IconButton, Input, PasswordInput, Sheet, T, TextLink, toast } from '@/ui';

const AREAS = ['sellers', 'products', 'catalog', 'orders', 'users', 'coupons', 'finance', 'settings', 'content', 'reports'];

function AdminAdmins() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const { me } = useAuth();
  const list = usePages<any>((page) => api(`/admin/users?role=ADMIN&limit=100&page=${page}`), []);
  const [editing, setEditing] = useState<any>(null);
  return (
    <>
      <ListPage
        title={t('admins')} fallback="/admin/more" list={list} right={<IconButton name="plus" label={t('newAdmin')} onPress={() => setEditing({})} testID="new-admin" />}
        row={(u) => (
          <Card>
            <T weight={600}>{u.name}</T>
            <T size={13.5} tone="muted">{u.email}</T>
            <T size={13.5}>{(u.adminPerms ?? []).map((p: string) => (p === '*' ? ta('superAdmin') : ta(`perm.${p}`))).join(', ') || '—'}</T>
            {u._id !== me?.id && <TextLink onPress={() => setEditing(u)}>{tc('edit')}</TextLink>}
          </Card>
        )}
      />
      {editing && <AdminSheet u={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); toast(tc('done')); void list.reload(); }} />}
    </>
  );
}

function AdminSheet({ u, onClose, onSaved }: { u: any; onClose: () => void; onSaved: () => void }) {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tu = useTranslations('auth');
  const tc = useTranslations('common');
  const [perms, setPerms] = useState<string[]>(u.adminPerms ?? []);
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const { busy, error, run } = useAction();
  const all = perms.includes('*');
  const save = () => run(async () => { if (u._id) await patch(`/admin/admins/${u._id}`, { perms }); else await post('/admin/admins', { ...f, email: f.email.trim(), perms }); onSaved(); });
  const revoke = () => run(async () => { if (await confirm(`${t('revoke')}?`, { text: u.name, yes: t('revoke'), no: tc('cancel') })) { await patch(`/admin/admins/${u._id}`, { perms: [], revoke: true }); onSaved(); } });
  return (
    <Sheet open tall onClose={onClose} title={u._id ? u.name : t('newAdmin')} footer={<Button full loading={busy} disabled={!perms.length} onPress={() => void save()}>{tc('save')}</Button>}>
      <View style={{ gap: 24, paddingBottom: 26 }}>
        {!u._id && (
          <>
            <Input label={tu('name')} value={f.name} onChangeText={(name) => setF({ ...f, name })} />
            <Input label={tu('email')} hint={ta('promoteNote')} dir="ltr" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" value={f.email} onChangeText={(email) => setF({ ...f, email })} />
            <PasswordInput label={tu('password')} hint={tu('passwordHint')} autoComplete="new-password" value={f.password} onChangeText={(password) => setF({ ...f, password })} />
          </>
        )}
        <Field label={t('perms')}>
          <View>
            <Check label={ta('superAdmin')} checked={all} onChange={(v) => setPerms(v ? ['*'] : [])} />
            {!all && AREAS.map((a) => <Check key={a} label={ta(`perm.${a}`)} checked={perms.includes(a)} onChange={(v) => setPerms(v ? [...perms, a] : perms.filter((x) => x !== a))} />)}
          </View>
        </Field>
        <ErrorText error={error} />
        {!!u._id && <TextLink tone="danger" onPress={() => void revoke()}>{t('revoke')}</TextLink>}
      </View>
    </Sheet>
  );
}
export default gated(AdminAdmins);

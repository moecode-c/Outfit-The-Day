import { tx } from '@otd/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { api, del, post, put } from '@/lib/api';
import { useAction, useAttempt, useLoad, useUploading } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { gated } from '@/panel/gate';
import { Badge, Button, Check, confirm, ErrorText, Field, hair, I18nInput, IconButton, ImagesInput, Img, Input, Screen, Select, Sheet, T, Tap, TextLink } from '@/ui';

const DEPTS = ['WOMEN', 'MEN', 'KIDS', 'UNISEX'];

function AdminCategories() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const c = useColors();
  const attempt = useAttempt();
  const q = useLoad<any[]>(() => api('/admin/categories'), []);
  const [editing, setEditing] = useState<any>(null);
  const roots = (q.data ?? []).filter((x) => !x.parent);
  const rows = roots.flatMap((r) => [r, ...(q.data ?? []).filter((x) => String(x.parent) === String(r._id))]);
  return (
    <Screen load={q} large={t('categories')} fallback="/admin/more" right={<IconButton name="plus" label={t('newCategory')} onPress={() => setEditing({})} />}>
      {rows.map((x) => (
        <View key={x._id} style={{ flexDirection: 'row', gap: 14, paddingVertical: 14, paddingStart: x.parent ? 26 : 0, borderTopWidth: x.parent ? hair : 1, borderColor: x.parent ? c.line : c.ink, alignItems: 'center' }}>
          {!x.parent && <Img src={x.image} w={44} ratio={4 / 5} />}
          <Tap onPress={() => setEditing(x)} style={{ flex: 1, gap: 3 }}>
            <T weight={x.parent ? 400 : 600}>{tx(x.name, locale)}</T>
            <T size={12.5} tone="muted">{[x.departments.map((d: string) => ta(`dept.${d}`)).join(', '), x.commissionRate != null && `${x.commissionRate}%`, !x.returnable && `${t('returnable')} ✕`].filter(Boolean).join(' · ')}</T>
          </Tap>
          {!x.active && <Badge tone="muted">{ta('off')}</Badge>}
          <TextLink tone="muted" onPress={() => attempt(async () => { if (await confirm(`${tc('delete')}?`, { text: tx(x.name, locale), yes: tc('delete'), no: tc('cancel') })) { await del(`/admin/categories/${x._id}`); await q.reload(); } })}>{tc('delete')}</TextLink>
        </View>
      ))}
      {editing && <CategorySheet c={editing} roots={roots} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void q.reload(); }} />}
    </Screen>
  );
}

function CategorySheet({ c, roots, onClose, onSaved }: { c: any; roots: any[]; onClose: () => void; onSaved: () => void }) {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const [f, setF] = useState({
    name: c.name ?? { en: '', ar: '' }, slug: c.slug ?? '', parent: c.parent ? String(c.parent) : '', departments: (c.departments ?? ['WOMEN']) as string[],
    image: c.image ? [c.image] : ([] as string[]), sort: String(c.sort ?? 0), active: c.active ?? true, returnable: c.returnable ?? true, commissionRate: String(c.commissionRate ?? ''),
  });
  const { busy, error, run } = useAction();
  const uploading = useUploading();
  const set = (p: any) => setF((x) => ({ ...x, ...p }));
  const save = () =>
    run(async () => {
      const body = { ...f, sort: Number(f.sort) || 0, parent: f.parent || null, slug: f.slug || undefined, image: f.image[0] ?? '', commissionRate: f.commissionRate === '' ? null : Number(f.commissionRate) };
      if (c._id) await put(`/admin/categories/${c._id}`, body);
      else await post('/admin/categories', body);
      onSaved();
    });
  return (
    <Sheet open tall onClose={onClose} title={c._id ? tx(c.name, locale) : t('newCategory')} footer={<Button full loading={busy} disabled={uploading || !f.departments.length || !f.name.en.trim()} onPress={() => void save()}>{tc('save')}</Button>}>
      <View style={{ gap: 24, paddingBottom: 26 }}>
        <I18nInput label={t('categories')} value={f.name} onChange={(name) => set({ name })} required />
        <Input label={t('slug')} dir="ltr" autoCapitalize="none" autoCorrect={false} value={f.slug} onChangeText={(slug) => set({ slug })} />
        <Select label={t('parent')} value={f.parent} onChange={(parent) => set({ parent })} options={[{ value: '', label: tc('none') }, ...roots.filter((r) => r._id !== c._id).map((r) => ({ value: r._id, label: tx(r.name, locale) }))]} />
        <Input label={t('sort')} number="signed" dir="ltr" value={f.sort} onChangeText={(sort) => set({ sort })} />
        <Field label={t('departments')}><View>{DEPTS.map((d) => <Check key={d} label={ta(`dept.${d}`)} checked={f.departments.includes(d)} onChange={(v) => set({ departments: v ? [...f.departments, d] : f.departments.filter((x) => x !== d) })} />)}</View></Field>
        <Input label={t('commissionOverride')} hint={ta('platformDefault')} number="decimal" dir="ltr" value={f.commissionRate} onChangeText={(commissionRate) => set({ commissionRate })} />
        <Field label={t('image')}><ImagesInput value={f.image} onChange={(image) => set({ image })} max={1} /></Field>
        <View><Check label={t('active')} checked={f.active} onChange={(active) => set({ active })} /><Check label={t('returnable')} checked={f.returnable} onChange={(returnable) => set({ returnable })} /></View>
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}
export default gated(AdminCategories);

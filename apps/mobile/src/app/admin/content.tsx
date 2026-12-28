import { tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { api, del, patch, post, put } from '@/lib/api';
import { useAction, useAttempt, useLoad, useUploading } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { GUTTER } from '@/lib/theme';
import { gated } from '@/panel/gate';
import { Badge, Button, Card, Check, confirm, Display, ErrorText, Failed, Field, I18nInput, IconButton, ImagesInput, Img, Input, ListSkeleton, Screen, Select, Sheet, T, Tabs, TextLink } from '@/ui';

type Tab = 'banners' | 'pages' | 'looks';

function AdminContent() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const attempt = useAttempt();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('banners');
  const [editing, setEditing] = useState<any>(null);
  const q = useLoad<{ tab: Tab; items: any[] }>(() => api(`/admin/${tab}`).then((items) => ({ tab, items })), [tab]);
  const items = q.data?.tab === tab ? q.data.items : null; // never the last tab's rows under this tab's name
  const remove = (path: string, name: string) => attempt(async () => { if (await confirm(`${tc('delete')}?`, { text: name, yes: tc('delete'), no: tc('cancel') })) { await del(path); await q.reload(); } });
  const w = (width - GUTTER * 2 - 12) / 2;
  const links = (x: any, path: string) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 14, marginTop: 4 }}><TextLink onPress={() => setEditing(x)}>{tc('edit')}</TextLink><TextLink tone="muted" onPress={() => remove(path, tx(x.title, locale))}>{tc('delete')}</TextLink></View>;
  return (
    <Screen large={t('content')} fallback="/admin/more" right={tab !== 'looks' ? <IconButton name="plus" label={tab === 'banners' ? t('newBanner') : tc('add')} onPress={() => setEditing({})} /> : undefined}>
      <Tabs value={tab} onChange={(v) => { setEditing(null); setTab(v); }} options={[{ value: 'banners', label: t('banners') }, { value: 'pages', label: t('pages') }, { value: 'looks', label: t('looks') }]} />
      {!items ? (q.loading ? <ListSkeleton image rows={3} /> : <Failed error={q.error} onRetry={q.retry} />) : !items.length ? <T tone="muted" center style={{ paddingVertical: 60 }}>{tc('empty')}</T> : tab === 'looks' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 28 }}>
          {items.map((l) => (
            <View key={l._id} style={{ width: w }}>
              <Img src={l.cover} w={w} ratio={3 / 4} style={{ opacity: l.active ? 1 : 0.4 }} />
              <T size={14.5} style={{ marginTop: 10 }} numberOfLines={1}>{tx(l.title, locale)}</T>
              <T size={12.5} tone="muted">{tx(l.seller?.storeName, locale)}</T>
              <Check label={t('featured')} checked={!!l.featured} onChange={(featured) => attempt(async () => { await patch(`/admin/looks/${l._id}`, { featured }); await q.reload(); })} />
              <Check label={t('active')} checked={!!l.active} onChange={(active) => attempt(async () => { await patch(`/admin/looks/${l._id}`, { active }); await q.reload(); })} />
            </View>
          ))}
        </View>
      ) : (
        <View style={{ gap: 14 }}>
          {items.map((x) => tab === 'banners' ? (
            <Card key={x._id}>
              {!!x.image && <Img src={x.image} w={width - GUTTER * 2 - 32} ratio={16 / 9} />}
              <Display size={21}>{tx(x.title, locale)}</Display>
              <T size={13.5} tone="muted">{x.placement} · {x.link || '—'} · {t('sort')} {x.sort}</T>
              <View style={{ flexDirection: 'row' }}>{x.active ? <Badge tone="solid">{t('active')}</Badge> : <Badge tone="muted">{ta('off')}</Badge>}</View>
              {links(x, `/admin/banners/${x._id}`)}
            </Card>
          ) : (
            <Card key={x._id}>
              <T weight={600}>{tx(x.title, locale)}</T>
              <T size={13.5} tone="muted" onPress={() => router.push(`/pages/${x.slug}`)} underline>/{x.slug}</T>
              {links(x, `/admin/pages/${x.slug}`)}
            </Card>
          ))}
        </View>
      )}
      {editing && tab === 'banners' && <BannerSheet b={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void q.reload(); }} />}
      {editing && tab === 'pages' && <PageSheet p={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void q.reload(); }} />}
    </Screen>
  );
}

type EditProps = { onClose: () => void; onSaved: () => void };

function BannerSheet({ b, onClose, onSaved }: EditProps & { b: any }) {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const e = { en: '', ar: '' };
  const [f, setF] = useState({ placement: b.placement ?? 'HERO', kicker: b.kicker ?? e, title: b.title ?? e, subtitle: b.subtitle ?? e, cta: b.cta ?? e, link: b.link ?? '', image: b.image ? [b.image] : ([] as string[]), sort: String(b.sort ?? 0), active: b.active ?? true });
  const { busy, error, run } = useAction();
  const uploading = useUploading();
  const set = (p: any) => setF((x) => ({ ...x, ...p }));
  const save = () => run(async () => { const body = { ...f, sort: Number(f.sort) || 0, image: f.image[0] ?? '' }; if (b._id) await put(`/admin/banners/${b._id}`, body); else await post('/admin/banners', body); onSaved(); });
  return (
    <Sheet open tall onClose={onClose} title={b._id ? tc('edit') : t('newBanner')} footer={<Button full loading={busy} disabled={uploading} onPress={() => void save()}>{tc('save')}</Button>}>
      <View style={{ gap: 24, paddingBottom: 26 }}>
        <Select label={t('placement')} value={f.placement} onChange={(placement) => set({ placement })} options={[{ value: 'HERO', label: 'HERO' }, { value: 'EDIT', label: 'EDIT' }]} />
        <Field label={t('image')}><ImagesInput value={f.image} onChange={(image) => set({ image })} max={1} /></Field>
        <I18nInput label={t('kicker')} value={f.kicker} onChange={(kicker) => set({ kicker })} />
        <I18nInput label={t('headline')} value={f.title} onChange={(title) => set({ title })} required />
        <I18nInput label={t('subtitle')} value={f.subtitle} onChange={(subtitle) => set({ subtitle })} />
        <I18nInput label={t('cta')} value={f.cta} onChange={(cta) => set({ cta })} />
        <Input label={t('link')} dir="ltr" autoCapitalize="none" autoCorrect={false} placeholder="/women" value={f.link} onChangeText={(link) => set({ link })} />
        <Input label={t('sort')} number="signed" dir="ltr" value={f.sort} onChangeText={(sort) => set({ sort })} />
        <Check label={t('active')} checked={f.active} onChange={(active) => set({ active })} />
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}

function PageSheet({ p, onClose, onSaved }: EditProps & { p: any }) {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const [f, setF] = useState({ slug: p.slug ?? '', title: p.title ?? { en: '', ar: '' }, body: p.body ?? { en: '', ar: '' } });
  const { busy, error, run } = useAction();
  return (
    <Sheet open tall onClose={onClose} title={p._id ? `/${p.slug}` : tc('add')} footer={<Button full loading={busy} disabled={!f.slug.trim()} onPress={() => void run(async () => { await (p._id ? put : post)('/admin/pages', f); onSaved(); })}>{tc('save')}</Button>}>
      <View style={{ gap: 24, paddingBottom: 26 }}>
        <Input label={t('slug')} dir="ltr" autoCapitalize="none" autoCorrect={false} editable={!p._id} value={f.slug} onChangeText={(s) => setF((x) => ({ ...x, slug: s.toLowerCase() }))} />
        <I18nInput label={t('headline')} value={f.title} onChange={(title) => setF((x) => ({ ...x, title }))} required />
        <I18nInput label={t('body')} value={f.body} onChange={(body) => setF((x) => ({ ...x, body }))} textarea />
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}
export default gated(AdminContent);

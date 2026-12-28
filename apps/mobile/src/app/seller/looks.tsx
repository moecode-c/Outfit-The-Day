import { firstImage, tx } from '@otd/shared';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { api, del, post, put } from '@/lib/api';
import { useAction, useAttempt, useLoad, useUploading } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { GUTTER, useColors } from '@/lib/theme';
import { Button, Check, confirm, Display, Empty, ErrorText, Field, I18nInput, Icon, IconButton, ImagesInput, Img, Screen, Sheet, Spinner, T, Tap, TextLink } from '@/ui';

export default function SellerLooks() {
  const t = useTranslations('seller');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const attempt = useAttempt();
  const { width } = useWindowDimensions();
  const w = (width - GUTTER * 2 - 12) / 2;
  const q = useLoad<any[]>(() => api('/seller/looks'), []);
  const [editing, setEditing] = useState<any>(null);
  return (
    <Screen load={q} large={t('looks')} fallback="/seller/more" right={<IconButton name="plus" label={t('newLook')} onPress={() => setEditing({})} testID="new-look" />}>
      {q.data && !q.data.length && <Empty icon="hanger" action={<Button onPress={() => setEditing({})}>{t('newLook')}</Button>}>{tc('empty')}</Empty>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, rowGap: 30 }}>
        {q.data?.map((l) => (
          <View key={l._id} style={{ width: w }}>
            <Tap onPress={() => setEditing(l)}><Img src={l.cover} w={w} ratio={3 / 4} style={{ opacity: l.active ? 1 : 0.4 }} /></Tap>
            <Display size={19} style={{ marginTop: 10 }} numberOfLines={2}>{tx(l.title, locale)}</Display>
            <T size={12.5} tone="muted">{ta('pieces', { n: l.products.length })}{l.featured ? ' · ★' : ''}</T>
            <View style={{ flexDirection: 'row', gap: 16, marginTop: 8 }}>
              <TextLink onPress={() => setEditing(l)}>{tc('edit')}</TextLink>
              <TextLink tone="muted" onPress={() => attempt(async () => { if (await confirm(`${tc('delete')}?`, { text: tx(l.title, locale), yes: tc('delete'), no: tc('cancel') })) { await del(`/seller/looks/${l._id}`); await q.reload(); } })}>{tc('delete')}</TextLink>
            </View>
          </View>
        ))}
      </View>
      {editing && <LookSheet look={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void q.reload(); }} />}
    </Screen>
  );
}

function LookSheet({ look, onClose, onSaved }: { look: any; onClose: () => void; onSaved: () => void }) {
  const t = useTranslations('seller');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const c = useColors();
  const { width } = useWindowDimensions();
  const w = Math.floor((width - GUTTER * 2 - 16) / 3);
  const products = useLoad<any>(() => api('/seller/products?status=LIVE&limit=100'), []);
  const [f, setF] = useState({
    title: look.title ?? { en: '', ar: '' },
    description: look.description ?? { en: '', ar: '' },
    cover: look.cover ? [look.cover] : ([] as string[]),
    products: (look.products ?? []).map((p: any) => String(p._id ?? p)) as string[],
    active: look.active ?? true,
  });
  // Products of this look that are no longer on sale stay listed, or they could never be taken out.
  const live: any[] = products.data?.items ?? [];
  const choices = [...(look.products ?? []).filter((p: any) => p?._id && !live.some((x) => x._id === p._id)), ...live];
  const { busy, error, run } = useAction();
  const uploading = useUploading();
  const toggle = (id: string) => setF((x) => ({ ...x, products: x.products.includes(id) ? x.products.filter((y) => y !== id) : x.products.length < 8 ? [...x.products, id] : x.products }));
  const save = () =>
    run(async () => {
      const body = { ...f, cover: f.cover[0] };
      if (look._id) await put(`/seller/looks/${look._id}`, body);
      else await post('/seller/looks', body);
      onSaved();
    });
  return (
    <Sheet open tall onClose={onClose} title={look._id ? tc('edit') : t('newLook')} footer={<Button full loading={busy} disabled={uploading || !f.cover.length || f.products.length < 2} onPress={() => void save()}>{tc('save')}</Button>}>
      <View style={{ gap: 26, paddingBottom: 26 }}>
        <I18nInput label={t('lookTitle')} value={f.title} onChange={(title) => setF((x) => ({ ...x, title }))} required />
        <I18nInput label={t('description')} value={f.description} onChange={(description) => setF((x) => ({ ...x, description }))} textarea />
        <Field label={t('cover')}><ImagesInput value={f.cover} onChange={(cover) => setF((x) => ({ ...x, cover }))} max={1} /></Field>
        <Field label={`${t('pickProducts')} (${f.products.length})`}>
          {!products.data && products.loading ? <Spinner /> : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {choices.map((p: any) => {
                const on = f.products.includes(p._id);
                return (
                  <Tap key={p._id} haptic onPress={() => toggle(p._id)} accessibilityState={{ selected: on }} accessibilityLabel={tx(p.title, locale)} style={{ width: w }}>
                    <Img src={firstImage(p)} w={w} ratio={3 / 4} style={{ opacity: on ? 1 : 0.6 }} />
                    {on && <View style={{ position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12, backgroundColor: c.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={14} color={c.canvas} /></View>}
                    <T size={11.5} numberOfLines={1} style={{ marginTop: 4 }}>{tx(p.title, locale)}</T>
                  </Tap>
                );
              })}
            </View>
          )}
        </Field>
        <Check label={ta('visible')} checked={f.active} onChange={(active) => setF((x) => ({ ...x, active }))} />
        <ErrorText error={error ?? products.error} />
      </View>
    </Sheet>
  );
}

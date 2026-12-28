import { money, tx } from '@otd/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post, put } from '@/lib/api';
import { useAction, useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { gated } from '@/panel/gate';
import { egpInput, fromEgp } from '@/panel/kit';
import { Badge, Button, Check, ErrorText, hair, I18nInput, Icon, IconButton, Input, PageTitle, Screen, Sheet, T, Tap } from '@/ui';

function AdminShipping() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const c = useColors();
  const q = useLoad<any[]>(() => api('/admin/governorates'), []);
  const [editing, setEditing] = useState<any>(null);
  return (
    <Screen load={q} title={t('shipping')} large={<PageTitle sub={<T size={14} tone="muted">{ta('shippingNote')}</T>}>{t('shipping')}</PageTitle>} fallback="/admin/more" right={<IconButton name="plus" label={tc('add')} onPress={() => setEditing({})} />}>
      {q.data?.map((g) => (
        <Tap key={g._id} scale={1} dim={0.5} onPress={() => setEditing(g)} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 62, borderTopWidth: hair, borderColor: c.line }}>
          <View style={{ flex: 1 }}><T tone={g.active ? 'ink' : 'muted'}>{tx(g.name, locale)}</T><T size={12.5} tone="muted">{ta('days')}: {g.etaDays}</T></View>
          {!g.active && <Badge tone="muted">{ta('off')}</Badge>}
          <T>{money(g.shippingFee, locale)}</T>
          <Icon name="next" size={14} color={c.muted} />
        </Tap>
      ))}
      {editing && <GovSheet g={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void q.reload(); }} />}
    </Screen>
  );
}

function GovSheet({ g, onClose, onSaved }: { g: any; onClose: () => void; onSaved: () => void }) {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const [f, setF] = useState({ name: g.name ?? { en: '', ar: '' }, fee: egpInput(g.shippingFee ?? 6000), etaDays: String(g.etaDays ?? 3), cities: (g.cities ?? []).join(', ') as string, active: g.active ?? true, sort: String(g.sort ?? 0) });
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      const body = { name: f.name, shippingFee: fromEgp(f.fee) ?? 0, etaDays: Number(f.etaDays) || 0, cities: f.cities.split(/[,،]/).map((x) => x.trim()).filter(Boolean), active: f.active, sort: Number(f.sort) || 0 };
      if (g._id) await put(`/admin/governorates/${g._id}`, body);
      else await post('/admin/governorates', body);
      onSaved();
    });
  return (
    <Sheet open tall onClose={onClose} title={g._id ? tx(g.name, locale) : tc('add')} footer={<Button full loading={busy} disabled={!f.name.en.trim()} onPress={() => void save()}>{tc('save')}</Button>}>
      <View style={{ gap: 24, paddingBottom: 26 }}>
        <I18nInput label={ta('governorate')} value={f.name} onChange={(name) => setF((x) => ({ ...x, name }))} required />
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1.3 }}><Input label={t('fee')} number="decimal" dir="ltr" value={f.fee} onChangeText={(fee) => setF({ ...f, fee })} /></View>
          <View style={{ flex: 1 }}><Input label={ta('days')} number dir="ltr" value={f.etaDays} onChangeText={(etaDays) => setF({ ...f, etaDays })} /></View>
          <View style={{ flex: 1 }}><Input label={t('sort')} number="signed" dir="ltr" value={f.sort} onChangeText={(sort) => setF({ ...f, sort })} /></View>
        </View>
        <Input label={t('cities')} multiline value={f.cities} onChangeText={(cities) => setF({ ...f, cities })} />
        <Check label={t('active')} checked={f.active} onChange={(active) => setF({ ...f, active })} />
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}
export default gated(AdminShipping);

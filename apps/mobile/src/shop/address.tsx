import { tx } from '@otd/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { post, put } from '@/lib/api';
import { useAction } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { Button, Check, ErrorText, hair, Input, Select, Sheet, T, Tap } from '@/ui';
import { useGovernorates } from './data';

export function AddressText({ a }: { a: any }) {
  const locale = useLocale();
  if (!a) return null;
  return (
    <View style={{ gap: 2 }}>
      <T size={14.5} weight={600}>{a.fullName}{a.label ? ` · ${a.label}` : ''}</T>
      <T size={14} tone="muted">{[a.building, a.street, a.area, a.city].filter(Boolean).join(', ')}</T>
      <T size={14} tone="muted">{tx(a.governorateName ?? a.governorate?.name, locale)} · {a.phone}</T>
      {!!a.notes && <T size={13.5} tone="muted">{a.notes}</T>}
    </View>
  );
}

/** Adding or changing an address, in a sheet. */
export function AddressSheet({ open, initial, onClose, onSaved }: { open: boolean; initial?: any; onClose: () => void; onSaved: (a: any) => void }) {
  return open ? <Form initial={initial} onClose={onClose} onSaved={onSaved} /> : null;
}

function Form({ initial, onClose, onSaved }: { initial?: any; onClose: () => void; onSaved: (a: any) => void }) {
  const t = useTranslations('account');
  const tc = useTranslations('common');
  const ta = useTranslations('auth');
  const locale = useLocale();
  const c = useColors();
  const govs = useGovernorates();
  const { busy, error, run } = useAction();
  const [cityFocus, setCityFocus] = useState(false);
  const [f, setF] = useState<any>({ label: '', fullName: '', phone: '', city: '', area: '', street: '', building: '', notes: '', isDefault: false, ...initial, governorate: initial?.governorate?._id ?? initial?.governorate ?? '' });
  const set = (k: string) => (v: any) => setF((x: any) => ({ ...x, [k]: v }));
  const cities: string[] = govs.find((g) => g._id === f.governorate)?.cities ?? [];
  const typed = f.city.trim().toLowerCase();
  const hints = cities.filter((x) => x.toLowerCase().includes(typed) && x.toLowerCase() !== typed).slice(0, 5);
  const ready = f.fullName.trim().length > 1 && f.phone && f.governorate && f.city.trim() && f.street.trim();
  const save = () => {
    const body = Object.fromEntries(['label', 'fullName', 'phone', 'governorate', 'city', 'area', 'street', 'building', 'notes', 'isDefault'].map((k) => [k, f[k]]));
    return run(async () => onSaved(initial?._id ? await put(`/account/addresses/${initial._id}`, body) : await post('/account/addresses', body)));
  };
  return (
    <Sheet open onClose={onClose} title={initial?._id ? t('addresses') : tc('add')} tall footer={<Button full loading={busy} disabled={!ready} onPress={() => void save()} testID="save-address">{tc('save')}</Button>}>
      <View style={{ gap: 22, paddingBottom: 28 }}>
        <Input label={t('fullName')} value={f.fullName} onChangeText={set('fullName')} autoComplete="name" testID="address-name" />
        <Input label={ta('phone')} dir="ltr" number keyboardType="phone-pad" placeholder="01xxxxxxxxx" value={f.phone} onChangeText={set('phone')} autoComplete="tel" testID="address-phone" />
        <Select label={t('governorate')} value={f.governorate} onChange={(v) => setF((x: any) => ({ ...x, governorate: v, city: v === x.governorate ? x.city : '' }))} options={govs.map((g) => ({ value: g._id, label: tx(g.name, locale) }))} testID="address-gov" />
        <View>
          <Input label={t('city')} value={f.city} onChangeText={set('city')} onFocus={() => setCityFocus(true)} onBlur={() => setCityFocus(false)} testID="address-city" />
          {cityFocus && hints.map((x) => <Tap key={x} onPress={() => set('city')(x)} style={{ minHeight: 44, justifyContent: 'center', borderBottomWidth: hair, borderColor: c.line }}><T size={14.5} tone="muted">{x}</T></Tap>)}
        </View>
        <Input label={t('area')} value={f.area} onChangeText={set('area')} />
        <Input label={t('street')} value={f.street} onChangeText={set('street')} autoComplete="street-address" testID="address-street" />
        <Input label={t('building')} value={f.building} onChangeText={set('building')} />
        <Input label={t('deliveryNotes')} value={f.notes} onChangeText={set('notes')} />
        <Input label={t('label')} value={f.label} onChangeText={set('label')} />
        <Check label={t('makeDefault')} checked={f.isDefault} onChange={set('isDefault')} />
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}

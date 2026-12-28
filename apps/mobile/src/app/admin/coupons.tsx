import { date, money, tx } from '@otd/shared';
import { useState } from 'react';
import { View } from 'react-native';
import { api, del, post, put } from '@/lib/api';
import { useAction, useAttempt, useLoad, usePages } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { gated } from '@/panel/gate';
import { egpInput, fromEgp, ListPage, Row, whole } from '@/panel/kit';
import { Badge, Button, Card, Check, confirm, DateInput, ErrorText, Field, IconButton, Input, isoDay, Radio, Select, Sheet, T, TextLink } from '@/ui';

function AdminCoupons() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const attempt = useAttempt();
  const list = usePages<any>(() => whole(api('/admin/coupons')), []);
  const [editing, setEditing] = useState<any>(null);
  return (
    <>
      <ListPage
        title={t('coupons')} fallback="/admin/more" list={list} note={<T size={14} tone="muted" style={{ marginBottom: 20, marginTop: -8 }}>{ta('couponNote')}</T>}
        right={<IconButton name="plus" label={t('newCoupon')} onPress={() => setEditing({})} testID="new-coupon" />}
        row={(c) => (
          <Card>
            <Row><T size={17} weight={600} style={{ flex: 1 }}>{c.code}</T>{c.active ? <Badge tone="solid">{t('active')}</Badge> : <Badge tone="muted">{ta('off')}</Badge>}</Row>
            <T>{c.type === 'PERCENT' ? `${c.value}%` : money(c.value, locale)}{c.maxDiscount ? ` · ≤ ${money(c.maxDiscount, locale)}` : ''}</T>
            <T size={13.5} tone="muted">{c.scope === 'GLOBAL' ? t('global') : c.sellers.map((s: any) => tx(s.storeName, locale)).join(', ')}</T>
            <T size={13.5} tone="muted">{t('used')}: {c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}{c.startsAt || c.endsAt ? ` · ${c.startsAt ? date(c.startsAt, locale) : '…'} – ${c.endsAt ? date(c.endsAt, locale) : '…'}` : ''}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 14, marginTop: 4 }}>
              <TextLink onPress={() => setEditing(c)}>{tc('edit')}</TextLink>
              <TextLink tone="muted" onPress={() => attempt(async () => { if (await confirm(`${tc('delete')} ${c.code}?`, { yes: tc('delete'), no: tc('cancel') })) { await del(`/admin/coupons/${c._id}`); await list.reload(); } })}>{tc('delete')}</TextLink>
            </View>
          </Card>
        )}
      />
      {editing && <CouponSheet c={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void list.reload(); }} />}
    </>
  );
}

function CouponSheet({ c, onClose, onSaved }: { c: any; onClose: () => void; onSaved: () => void }) {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const locale = useLocale();
  const sellers = useLoad<any[]>(() => api('/brands'), []); // public list: a coupons-only admin may not read /admin/sellers
  const brands = [...(sellers.data ?? []), ...(c.sellers ?? []).filter((s: any) => s?._id && sellers.data && !sellers.data.some((x) => x._id === s._id))];
  const day = (x?: string) => (x ? isoDay(new Date(x)) : ''); // whole days on the admin's own clock, not UTC
  const [f, setF] = useState({
    code: c.code ?? '', type: c.type ?? 'PERCENT', value: c.type === 'FIXED' ? egpInput(c.value) : String(c.value ?? ''),
    maxDiscount: egpInput(c.maxDiscount), minOrder: egpInput(c.minOrder), usageLimit: String(c.usageLimit ?? ''), perCustomerLimit: String(c.perCustomerLimit ?? ''),
    startsAt: day(c.startsAt), endsAt: day(c.endsAt), newCustomersOnly: !!c.newCustomersOnly, excludesDiscounted: !!c.excludesDiscounted,
    scope: c.scope ?? 'GLOBAL', sellers: (c.sellers ?? []).map((s: any) => String(s._id ?? s)) as string[], active: c.active ?? true,
  });
  const { busy, error, run } = useAction();
  const set = (p: any) => setF((x) => ({ ...x, ...p }));
  const num = (v: string) => (v === '' ? null : Number(v));
  const at = (d: string, end?: boolean) => {
    if (!d) return null;
    const [y, m, dd] = d.split('-').map(Number);
    return (end ? new Date(y, m - 1, dd, 23, 59, 59) : new Date(y, m - 1, dd)).toISOString();
  };
  const save = () =>
    run(async () => {
      const body = {
        code: f.code.trim(), type: f.type, value: f.type === 'FIXED' ? fromEgp(f.value) : Number(f.value),
        maxDiscount: fromEgp(f.maxDiscount), minOrder: fromEgp(f.minOrder), usageLimit: num(f.usageLimit), perCustomerLimit: num(f.perCustomerLimit),
        startsAt: at(f.startsAt), endsAt: at(f.endsAt, true),
        newCustomersOnly: f.newCustomersOnly, excludesDiscounted: f.excludesDiscounted, scope: f.scope, sellers: f.scope === 'SELLERS' ? f.sellers : [], active: f.active,
      };
      if (c._id) await put(`/admin/coupons/${c._id}`, body);
      else await post('/admin/coupons', body);
      onSaved();
    });
  const two = (a: React.ReactNode, b: React.ReactNode) => <View style={{ flexDirection: 'row', gap: 18, alignItems: 'flex-end' }}><View style={{ flex: 1 }}>{a}</View><View style={{ flex: 1 }}>{b}</View></View>;
  return (
    <Sheet open tall onClose={onClose} title={c._id ? c.code : t('newCoupon')} footer={<Button full loading={busy} disabled={!f.code.trim() || !f.value} onPress={() => void save()} testID="save-coupon">{tc('save')}</Button>}>
      <View style={{ gap: 24, paddingBottom: 26 }}>
        <Input label={t('code')} dir="ltr" autoCapitalize="characters" autoCorrect={false} value={f.code} onChangeText={(v) => set({ code: v.toUpperCase() })} testID="coupon-code" />
        {two(<Select label={t('type')} value={f.type} onChange={(type) => set({ type })} options={[{ value: 'PERCENT', label: t('percent') }, { value: 'FIXED', label: t('fixed') }]} />, <Input label={t('value')} number="decimal" dir="ltr" value={f.value} onChangeText={(value) => set({ value })} testID="coupon-value" />)}
        {two(<Input label={t('maxDiscount')} number="decimal" dir="ltr" value={f.maxDiscount} onChangeText={(maxDiscount) => set({ maxDiscount })} />, <Input label={t('minOrder')} number="decimal" dir="ltr" value={f.minOrder} onChangeText={(minOrder) => set({ minOrder })} />)}
        {two(<Input label={t('usageLimit')} number dir="ltr" value={f.usageLimit} onChangeText={(usageLimit) => set({ usageLimit })} />, <Input label={t('perCustomer')} number dir="ltr" value={f.perCustomerLimit} onChangeText={(perCustomerLimit) => set({ perCustomerLimit })} />)}
        {two(<DateInput clearable label={tc('from')} value={f.startsAt} onChange={(startsAt) => set({ startsAt })} />, <DateInput clearable label={tc('to')} value={f.endsAt} onChange={(endsAt) => set({ endsAt })} />)}
        <View>
          <Check label={t('newCustomersOnly')} checked={f.newCustomersOnly} onChange={(v) => set({ newCustomersOnly: v })} />
          <Check label={t('excludesDiscounted')} checked={f.excludesDiscounted} onChange={(v) => set({ excludesDiscounted: v })} />
          <Check label={t('active')} checked={f.active} onChange={(v) => set({ active: v })} />
        </View>
        <Field label={t('scope')}>
          <View style={{ gap: 10 }}>
            <Radio label={t('global')} checked={f.scope === 'GLOBAL'} onChange={() => set({ scope: 'GLOBAL' })} />
            <Radio label={t('local')} checked={f.scope === 'SELLERS'} onChange={() => set({ scope: 'SELLERS' })} />
            {f.scope === 'SELLERS' && brands.map((s) => <Check key={s._id} label={tx(s.storeName, locale)} checked={f.sellers.includes(s._id)} onChange={(v) => set({ sellers: v ? [...f.sellers, s._id] : f.sellers.filter((x) => x !== s._id) })} />)}
          </View>
        </Field>
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}
export default gated(AdminCoupons);

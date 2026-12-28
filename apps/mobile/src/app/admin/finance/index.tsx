import { date, money, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post } from '@/lib/api';
import { useAction, useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useCan } from '@/panel/admin';
import { gated } from '@/panel/gate';
import { signed } from '@/panel/invoice';
import { Buttons, fromEgp, Row } from '@/panel/kit';
import { InvoiceStatus, SellerStatus } from '@/shop/status';
import { Button, Card, DownloadButton, ErrorText, FileLink, Input, ListSkeleton, PageTitle, ReasonSheet, Screen, Section, Sheet, T, Tabs, TextLink, toast, useShown } from '@/ui';

type Money = { kind: 'cash' | 'adjust'; seller: any };

function AdminFinance() {
  const t = useTranslations('admin');
  const ts = useTranslations('seller');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const can = useCan();
  const ov = useLoad<any>(() => api('/admin/finance/overview'), []);
  const [status, setStatus] = useState('');
  const inv = useLoad<any[]>(() => api(`/admin/finance/invoices?status=${status}`), [status]);
  const invoices = useShown(inv.data, 20);
  const [rejecting, setRejecting] = useState<any>(null);
  const [extending, setExtending] = useState<any>(null);
  const [days, setDays] = useState('7');
  const [action, setAction] = useState<Money | null>(null);
  const [acting, setActing] = useState('');
  const act = useAction();
  const reload = () => Promise.all([ov.reload(), inv.reload()]);
  const go = (what: string, fn: () => Promise<unknown>) => {
    setActing(what);
    void act.run(async () => { await fn(); setRejecting(null); setExtending(null); await reload(); });
  };
  const d = ov.data;
  return (
    <Screen load={ov} title={t('finance')} fallback="/admin/more" large={<PageTitle sub={d?.lastRun ? <T size={14} tone="muted">{t('lastRun', { date: date(d.lastRun, locale, true) })}</T> : undefined}>{t('finance')}</PageTitle>}>
      {d && (
        <>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button size="sm" style={{ flex: 1 }} loading={act.busy && acting === 'bill'} onPress={() => go('bill', async () => { const r = await post('/admin/finance/run-billing'); toast(ta('invoicesCreated', { n: r.created ?? 0 })); })}>{t('runBilling')}</Button>
            <Button size="sm" variant="outline" style={{ flex: 1 }} loading={act.busy && acting === 'late'} onPress={() => go('late', async () => { await post('/admin/finance/enforce'); toast(tc('done')); })}>{ta('enforce')}</Button>
          </View>
          {!rejecting && !extending && <View style={{ marginTop: 12 }}><ErrorText error={act.error} /></View>}

          <Section title={`${t('pendingPayments')} (${d.pendingPayments.length})`}>
            <View style={{ gap: 12 }}>
              {!d.pendingPayments.length && <T tone="muted">{tc('empty')}</T>}
              {d.pendingPayments.map((p: any) => (
                <Card key={p._id}>
                  <Row><T weight={600} style={{ flex: 1 }}>{tx(p.seller?.storeName, locale)}</T><T weight={600}>{money(p.amount, locale)}</T></Row>
                  <T size={13.5} tone="muted">{date(p.createdAt, locale, true)}</T>
                  {p.file ? <FileLink path={p.file} icon="image">{p.referenceNo}</FileLink> : <T size={13.5}>{p.referenceNo}</T>}
                  <Buttons><Button size="sm" loading={act.busy && acting === p._id} onPress={() => go(p._id, () => post(`/admin/finance/payments/${p._id}/confirm`))}>{tc('confirm')}</Button><Button size="sm" variant="outline" onPress={() => { act.reset(); setRejecting(p); }}>{tc('reject')}</Button></Buttons>
                </Card>
              ))}
            </View>
          </Section>

          <Section title={t('balances')}>
            <View style={{ gap: 12 }}>
              {!d.balances.length && <T tone="muted">{tc('empty')}</T>}
              {d.balances.map((b: any) => (
                <Card key={b._id}>
                  <Row><T weight={600} style={{ flex: 1 }} onPress={can('sellers') ? () => router.push(`/admin/sellers/${b._id}`) : undefined}>{tx(b.seller?.storeName, locale)}</T>{b.seller?.status && <SellerStatus s={b.seller.status} />}</Row>
                  <T size={17} tone={b.balance > 0 ? 'ink' : 'muted'}>{signed(b.balance, locale)}</T>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 14 }}>
                    <TextLink onPress={() => setAction({ kind: 'cash', seller: b })}>{t('recordCash')}</TextLink>
                    <TextLink onPress={() => setAction({ kind: 'adjust', seller: b })}>±</TextLink>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}><DownloadButton compact path={`/admin/finance/sellers/${b._id}/statement/pdf`} name={`otd-statement-${b._id.slice(-6)}`}>PDF</DownloadButton><DownloadButton compact path={`/admin/finance/sellers/${b._id}/statement/xlsx`} name={`otd-statement-${b._id.slice(-6)}`}>XLSX</DownloadButton></View>
                </Card>
              ))}
            </View>
          </Section>

          <Section title={ts('invoices')}>
            <Tabs value={status} onChange={setStatus} options={[{ value: '', label: tc('all') }, ...['DUE', 'OVERDUE', 'PAID', 'CREDIT'].map((s) => ({ value: s, label: ts(`invoiceStatus.${s}`) }))]} />
            <View style={{ gap: 12 }}>
              {inv.loading ? <ListSkeleton rows={2} /> : !inv.data?.length ? <T tone="muted">{tc('empty')}</T> : invoices.shown.map((i) => (
                <Card key={i._id} onPress={() => router.push(`/admin/finance/invoices/${i._id}`)}>
                  <Row><T weight={600}>{i.number}</T><InvoiceStatus s={i.status} /></Row>
                  <T size={13.5} tone="muted">{tx(i.seller?.storeName, locale)} · {date(i.periodStart, locale)} – {date(i.periodEnd, locale)}</T>
                  <Row><T size={14}>{ts('amountDue')}: {money(i.amountDue, locale)}</T><T size={13.5} tone="muted">{ts('paid')}: {money(i.paid, locale)}</T></Row>
                  <Row><T size={13.5} tone="muted">{ts('due')}: {date(i.dueAt, locale)}</T>{['DUE', 'OVERDUE'].includes(i.status) && <TextLink onPress={() => { act.reset(); setDays('7'); setExtending(i); }}>{t('extend').replace(/\s*\(.*\)/, '')}</TextLink>}</Row>
                </Card>
              ))}
              {!inv.loading && invoices.more && <Button variant="outline" full onPress={invoices.more}>{tc('more')}</Button>}
            </View>
          </Section>
        </>
      )}
      <ReasonSheet open={!!rejecting} title={tc('reject')} onClose={() => setRejecting(null)} busy={act.busy} error={act.error} onSubmit={(reason) => go(rejecting._id, () => post(`/admin/finance/payments/${rejecting._id}/reject`, { reason }))} />
      <Sheet open={!!extending} onClose={() => setExtending(null)} title={extending?.number} footer={<Button full loading={act.busy} disabled={!(Number(days) > 0)} onPress={() => go(extending._id, () => post(`/admin/finance/invoices/${extending._id}/extend`, { days: Number(days) }))}>{tc('save')}</Button>}>
        <View style={{ gap: 14, paddingBottom: 20 }}><Input label={t('extend')} number value={days} onChangeText={setDays} /><ErrorText error={act.error} /></View>
      </Sheet>
      {action && <MoneySheet {...action} onClose={() => setAction(null)} onDone={() => { setAction(null); toast(tc('done')); void reload(); }} />}
    </Screen>
  );
}

function MoneySheet({ kind, seller, onClose, onDone }: Money & { onClose: () => void; onDone: () => void }) {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const locale = useLocale();
  const [amount, setAmount] = useState('');
  const [text, setText] = useState('');
  const { busy, error, run } = useAction();
  const cash = kind === 'cash';
  const piasters = fromEgp(amount);
  return (
    <Sheet open onClose={onClose} title={cash ? t('recordCash') : '±'} footer={<Button full loading={busy} disabled={!piasters || !text.trim()} onPress={() => void run(async () => { await post(`/admin/finance/${kind}`, { seller: seller._id, amount: piasters, ...(cash ? { receiptNo: text } : { note: text }) }); onDone(); })}>{tc('save')}</Button>}>
      <View style={{ gap: 22, paddingBottom: 22 }}>
        <T weight={600}>{tx(seller.seller?.storeName, locale)}</T>
        <Input label={cash ? 'EGP' : t('adjust')} number={cash ? 'decimal' : 'signed'} dir="ltr" value={amount} onChangeText={setAmount} />
        <Input label={cash ? t('receiptNo') : t('note')} value={text} onChangeText={setText} />
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}
export default gated(AdminFinance);

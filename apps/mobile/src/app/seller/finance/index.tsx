import { date, money } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post } from '@/lib/api';
import { useAction, useLoad, useUploading } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { Entry } from '@/panel/invoice';
import { fromEgp, Row } from '@/panel/kit';
import { InvoiceStatus } from '@/shop/status';
import { Button, Card, DownloadButton, ErrorText, Field, FileInput, Input, Screen, Select, Sheet, Stat, Stats, T, Tabs, TextLink, toast, useShown } from '@/ui';

export default function SellerFinance() {
  const t = useTranslations('seller');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const q = useLoad<any>(() => api('/seller/finance'), []);
  const d = q.data;
  const [tab, setTab] = useState<'invoices' | 'statement' | 'payments'>('invoices');
  const [paying, setPaying] = useState(false);
  const entries = useShown<any>(d?.entries, 40);
  const rows = d ? { invoices: d.invoices, statement: d.entries, payments: d.payments }[tab] : [];
  return (
    <Screen load={q} large={t('finance')} fallback="/seller/more" footer={d?.balance > 0 ? <Button size="lg" full onPress={() => setPaying(true)}>{t('payCommission')}</Button> : undefined}>
      {d && (
        <>
          <Stats>
            <Stat label={d.balance < 0 ? t('credit') : t('balance')} value={money(Math.abs(d.balance), locale)} />
            <Stat label={t('commissionTotal')} value={money(d.totals.commission, locale)} />
            <Stat label={t('couponCredits')} value={money(d.totals.couponCredits, locale)} />
            <Stat label={t('paid')} value={money(d.totals.paid, locale)} hint={`${t('reversals')}: ${money(d.totals.reversals, locale)}`} />
          </Stats>
          <View style={{ flexDirection: 'row', gap: 10, marginVertical: 22 }}>
            <View style={{ flex: 1 }}><DownloadButton path="/seller/finance/statement/pdf" name="otd-statement">{tc('downloadPdf')}</DownloadButton></View>
            <View style={{ flex: 1 }}><DownloadButton path="/seller/finance/statement/xlsx" name="otd-statement">{tc('downloadXlsx')}</DownloadButton></View>
          </View>
          <Tabs value={tab} onChange={setTab} options={[{ value: 'invoices', label: t('invoices') }, { value: 'statement', label: t('statement') }, { value: 'payments', label: t('payments') }]} />
          {!rows.length && <T tone="muted" center style={{ paddingVertical: 48 }}>{tc('empty')}</T>}
          {tab === 'invoices' && (
            <View style={{ gap: 12 }}>
              {d.invoices.map((i: any) => (
                <Card key={i._id} onPress={() => router.push(`/seller/finance/invoices/${i._id}`)}>
                  <Row><T weight={600}>{i.number}</T><InvoiceStatus s={i.status} /></Row>
                  <T size={13.5} tone="muted">{date(i.periodStart, locale)} – {date(i.periodEnd, locale)}</T>
                  <Row><T size={14}>{t('amountDue')}: {money(i.amountDue, locale)}</T><T size={13.5} tone="muted">{t('paid')}: {money(i.paid, locale)}</T></Row>
                  <T size={13.5} tone="muted">{t('due')}: {date(i.dueAt, locale)}</T>
                </Card>
              ))}
            </View>
          )}
          {tab === 'statement' && <View>{entries.shown.map((e) => <Entry key={e._id} e={e} />)}{entries.more && <View style={{ paddingTop: 20, alignItems: 'center' }}><TextLink onPress={entries.more}>{tc('more')}</TextLink></View>}</View>}
          {tab === 'payments' && (
            <View style={{ gap: 12 }}>
              {d.payments.map((p: any) => (
                <Card key={p._id}>
                  <Row><T weight={600}>{money(p.amount, locale)}</T><T size={13.5}>{t(`paymentStatus.${p.status}`)}</T></Row>
                  <T size={13.5} tone="muted">{[date(p.createdAt, locale), p.referenceNo || p.receiptNo, p.method === 'CASH' && ta('cash')].filter(Boolean).join(' · ')}</T>
                  {!!p.reason && <T size={13.5}>{p.reason}</T>}
                </Card>
              ))}
            </View>
          )}
          {paying && <PaySheet d={d} onClose={() => setPaying(false)} onDone={() => { setPaying(false); toast(tc('done')); void q.reload(); }} />}
        </>
      )}
    </Screen>
  );
}

function PaySheet({ d, onClose, onDone }: { d: any; onClose: () => void; onDone: () => void }) {
  const t = useTranslations('seller');
  const tc = useTranslations('common');
  const to = useTranslations('orders');
  const locale = useLocale();
  const open: any[] = d.invoices.filter((i: any) => ['DUE', 'OVERDUE'].includes(i.status));
  const [invoice, setInvoice] = useState<string>(open[0]?._id ?? '');
  const inv = open.find((i) => i._id === invoice);
  const [amount, setAmount] = useState(String(((inv ? inv.amountDue - inv.paid : d.balance) || 0) / 100));
  const [file, setFile] = useState('');
  const [ref, setRef] = useState('');
  const { busy, error, run } = useAction();
  const uploading = useUploading();
  return (
    <Sheet open tall onClose={onClose} title={t('payCommission')} footer={<Button full loading={busy} disabled={!file || uploading || ref.trim().length < 4 || !(Number(amount) > 0)} onPress={() => void run(async () => { await post('/seller/finance/payments', { invoice: invoice || undefined, amount: fromEgp(amount), file, referenceNo: ref.trim() }); onDone(); })}>{tc('submit')}</Button>}>
      <View style={{ gap: 24, paddingBottom: 26 }}>
        <T tone="muted" selectable>{t('payInstructions', { handle: d.platformInstapay || '—' })}</T>
        {!!open.length && <Select label={t('invoice')} value={invoice} onChange={(v) => { setInvoice(v); const i = open.find((x) => x._id === v); if (i) setAmount(String((i.amountDue - i.paid) / 100)); }} options={[{ value: '', label: '—' }, ...open.map((i) => ({ value: i._id, label: `${i.number} · ${money(i.amountDue - i.paid, locale)}` }))]} />}
        <Input label={t('amount')} number="decimal" dir="ltr" value={amount} onChangeText={setAmount} />
        <Field label={to('uploadProof')}><FileInput images value={file} onChange={setFile} /></Field>
        <Input label={to('referenceNo')} dir="ltr" autoCapitalize="characters" autoCorrect={false} value={ref} onChangeText={setRef} />
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}

import { date } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post, qs } from '@/lib/api';
import { useAction, usePages, useUploading } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { Buttons, ListPage, Row, whole } from '@/panel/kit';
import { ReturnBody } from '@/panel/order-parts';
import { ReturnStatus } from '@/shop/status';
import { Badge, Button, Card, Check, ErrorText, Field, FileInput, ReasonSheet, Sheet, T, TextLink } from '@/ui';

export default function SellerReturns() {
  const t = useTranslations('seller');
  const tr = useTranslations('returns');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const [status, setStatus] = useState('');
  const list = usePages<any>(() => whole(api(`/seller/returns${qs({ status })}`)), [status]);
  const [open, setOpen] = useState<{ r: any; what: 'reject' | 'received' | 'refunded' } | null>(null);
  const [acting, setActing] = useState('');
  const act = useAction();
  const go = (r: any, action: string, body: any = {}) => {
    setActing(r._id);
    void act.run(async () => { await post(`/seller/returns/${r._id}/${action}`, body); setOpen(null); await list.reload(); });
  };
  const show = (r: any, what: 'reject' | 'received' | 'refunded') => {
    act.reset();
    setActing(r._id);
    setOpen({ r, what });
  };
  return (
    <>
      <ListPage
        title={t('returns')} back={false} list={list} tab={status} onTab={setStatus}
        tabs={['', 'REQUESTED', 'APPROVED', 'RECEIVED', 'REFUNDED', 'REJECTED'].map((s) => ({ value: s, label: s ? tr(`status.${s}`) : tc('all') }))}
        row={(r) => (
          <Card>
            <Row><T weight={600}>{r.number}</T><View style={{ flexDirection: 'row', gap: 6 }}>{r.flagged && <Badge tone="danger">!</Badge>}<ReturnStatus s={r.status} /></View></Row>
            <T size={13.5} tone="muted">{r.customer?.name} · {date(r.createdAt, locale)} · {tr(`reasons.${r.reason}`)}</T>
            <TextLink onPress={() => router.push(`/seller/orders/${r.subOrder?._id}`)}>{r.subOrder?.number}</TextLink>
            <ReturnBody r={r} />
            <T size={12.5} tone="muted">{r.returnShippingPaidBy === 'SELLER' ? t('returnShippingYou') : t('returnShippingCustomer')}{r.status === 'REQUESTED' && r.sellerDeadline ? ` · ${t('deadline', { date: date(r.sellerDeadline, locale, true) })}` : ''}</T>
            {!!r.adminNote && <T size={14}>OTD: {r.adminNote}</T>}
            {acting === r._id && !open && <ErrorText error={act.error} />}
            <Buttons>
              {r.status === 'REQUESTED' && <><Button size="sm" loading={act.busy && acting === r._id && !open} onPress={() => go(r, 'approve')}>{t('approve')}</Button><Button size="sm" variant="outline" onPress={() => show(r, 'reject')}>{tc('reject')}</Button></>}
              {r.status === 'APPROVED' && <Button size="sm" onPress={() => show(r, 'received')}>{t('markReceived')}</Button>}
              {r.status === 'RECEIVED' && <Button size="sm" onPress={() => show(r, 'refunded')}>{t('markRefunded')}</Button>}
            </Buttons>
          </Card>
        )}
      />
      <ReasonSheet open={open?.what === 'reject'} title={tc('reject')} onClose={() => setOpen(null)} busy={act.busy} error={act.error} onSubmit={(reason) => go(open!.r, 'reject', { reason })} />
      {open?.what === 'received' && <Receive onClose={() => setOpen(null)} busy={act.busy} error={act.error} onSubmit={(restock) => go(open.r, 'received', { restock })} />}
      {open?.what === 'refunded' && <Refund onClose={() => setOpen(null)} busy={act.busy} error={act.error} onSubmit={(p) => go(open.r, 'refunded', { refundProof: p || undefined })} />}
    </>
  );
}

function Receive({ onClose, onSubmit, busy, error }: { onClose: () => void; onSubmit: (restock: boolean) => void; busy: boolean; error: any }) {
  const t = useTranslations('seller');
  const [restock, setRestock] = useState(true);
  return (
    <Sheet open onClose={onClose} title={t('markReceived')} footer={<Button full loading={busy} onPress={() => onSubmit(restock)}>{t('markReceived')}</Button>}>
      <View style={{ gap: 14, paddingBottom: 20 }}><Check label={t('restock')} checked={restock} onChange={setRestock} /><ErrorText error={error} /></View>
    </Sheet>
  );
}

function Refund({ onClose, onSubmit, busy, error }: { onClose: () => void; onSubmit: (proof: string) => void; busy: boolean; error: any }) {
  const t = useTranslations('seller');
  const [proof, setProof] = useState('');
  const uploading = useUploading();
  return (
    <Sheet open onClose={onClose} title={t('markRefunded')} footer={<Button full loading={busy} disabled={uploading} onPress={() => onSubmit(proof)}>{t('markRefunded')}</Button>}>
      <View style={{ gap: 14, paddingBottom: 20 }}><Field label={t('refundProof')}><FileInput value={proof} onChange={setProof} /></Field><ErrorText error={error} /></View>
    </Sheet>
  );
}

import { date, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post } from '@/lib/api';
import { useAction, usePages } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { gated } from '@/panel/gate';
import { ListPage, Row, whole } from '@/panel/kit';
import { ReturnBody } from '@/panel/order-parts';
import { ReturnStatus } from '@/shop/status';
import { Badge, Button, Card, Check, ErrorText, Input, Sheet, T, TextLink } from '@/ui';

function AdminReturns() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const tr = useTranslations('returns');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const [tab, setTab] = useState('flagged');
  const [noting, setNoting] = useState<any>(null);
  const list = usePages<any>(() => whole(api(`/admin/returns?${tab === 'flagged' ? 'flagged=true' : `status=${tab}`}`)), [tab]);
  return (
    <>
      <ListPage
        title={t('returns')} fallback="/admin/more" list={list} tab={tab} onTab={setTab}
        tabs={[{ value: 'flagged', label: t('flagged') }, { value: '', label: tc('all') }, ...['REQUESTED', 'APPROVED', 'RECEIVED', 'REFUNDED', 'REJECTED'].map((s) => ({ value: s, label: tr(`status.${s}`) }))]}
        row={(r) => (
          <Card>
            <Row><T weight={600}>{r.number}</T><ReturnStatus s={r.status} /></Row>
            {(r.flagged || r.disputed) && <View style={{ flexDirection: 'row', gap: 6 }}>{r.flagged && <Badge tone="danger">{t('flagged')}</Badge>}{r.disputed && <Badge>{tr('disputed')}</Badge>}</View>}
            <T size={13.5} tone="muted">{tx(r.seller?.storeName, locale)} · {date(r.createdAt, locale)} · {tr(`reasons.${r.reason}`)}</T>
            <T size={13.5} tone="muted">{[r.customer?.name, r.customer?.email].filter(Boolean).join(' · ')}</T>
            {r.subOrder?._id && <TextLink onPress={() => router.push(`/admin/orders/${r.subOrder._id}`)}>{r.subOrder.number}</TextLink>}
            <ReturnBody r={r} />
            {!!r.rejectReason && <T size={14}>{ta('rejectedBecause', { reason: r.rejectReason })}</T>}
            {r.events?.filter((e: any) => ['DISPUTED', 'FLAGGED'].includes(e.status)).map((e: any, k: number) => <T key={k} size={13.5} tone="muted">{e.status === 'DISPUTED' ? tr('disputed') : t('flagged')}: {e.note}</T>)}
            {!!r.adminNote && <T size={14}>{ta('noteLabel', { note: r.adminNote })}</T>}
            <TextLink onPress={() => setNoting(r)}>{t('addNote')}</TextLink>
          </Card>
        )}
      />
      {noting && <NoteSheet r={noting} onClose={() => setNoting(null)} onDone={() => { setNoting(null); void list.reload(); }} />}
    </>
  );
}

function NoteSheet({ r, onClose, onDone }: { r: any; onClose: () => void; onDone: () => void }) {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const [note, setNote] = useState(r.adminNote ?? '');
  const [resolve, setResolve] = useState(!!r.flagged);
  const { busy, error, run } = useAction();
  return (
    <Sheet open onClose={onClose} title={`${t('addNote')} · ${r.number}`} footer={<Button full loading={busy} disabled={!note.trim()} onPress={() => void run(async () => { await post(`/admin/returns/${r._id}/note`, { note, resolve }); onDone(); })}>{t('addNote')}</Button>}>
      <View style={{ gap: 18, paddingBottom: 22 }}>
        <Input label={t('note')} multiline value={note} onChangeText={setNote} />
        <Check label={t('resolve')} checked={resolve} onChange={setResolve} />
        <T size={13} tone="muted">{ta('bothNotified')}</T>
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}
export default gated(AdminReturns);

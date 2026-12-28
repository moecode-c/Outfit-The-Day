import { date } from '@otd/shared';
import { useState } from 'react';
import { api } from '@/lib/api';
import { usePages } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { gated } from '@/panel/gate';
import { ListPage, Row, whole } from '@/panel/kit';
import { Html } from '@/shop/html';
import { Badge, Card, Sheet, T } from '@/ui';

/** Every email sent, kept here too: handy before an email service is set up. */
function Outbox() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const locale = useLocale();
  const list = usePages<any>(() => whole(api('/admin/outbox')), []);
  const [open, setOpen] = useState<any>(null);
  return (
    <>
      <ListPage
        title={t('outbox')} fallback="/admin/more" list={list}
        row={(m) => (
          <Card onPress={() => setOpen(m)}>
            <Row><T size={13} tone="muted">{date(m.createdAt, locale, true)}</T>{m.sent ? <Badge tone="solid">{ta('emailSent')}</Badge> : m.error ? <Badge tone="danger">{ta('emailError')}</Badge> : <Badge tone="muted">{ta('emailStored')}</Badge>}</Row>
            <T weight={600} numberOfLines={2}>{m.subject}</T>
            <T size={13.5} tone="muted" numberOfLines={1}>{m.to}</T>
          </Card>
        )}
      />
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.subject} tall>{open && <Html html={open.html} />}</Sheet>
    </>
  );
}
export default gated(Outbox);

import { date, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { api, post } from '@/lib/api';
import { useAttempt, usePages } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { gated } from '@/panel/gate';
import { ListPage, Row, whole } from '@/panel/kit';
import { Card, Stars, T, Tap, TextLink } from '@/ui';

function AdminReviews() {
  const t = useTranslations('admin');
  const ta = useTranslations('app');
  const locale = useLocale();
  const router = useRouter();
  const attempt = useAttempt();
  const [hidden, setHidden] = useState('false');
  const list = usePages<any>(() => whole(api(`/admin/reviews?hidden=${hidden}`)), [hidden]);
  return (
    <ListPage
      title={t('reviews')} fallback="/admin/more" list={list} tab={hidden} onTab={setHidden} tabs={[{ value: 'false', label: ta('visible') }, { value: 'true', label: ta('hidden') }]}
      row={(r) => (
        <Card>
          <Row><Stars value={r.rating} /><T size={12.5} tone="muted">{date(r.createdAt, locale)}</T></Row>
          {!!r.text && <T>{r.text}</T>}
          <Tap disabled={!r.product?.slug} onPress={() => router.push(`/p/${r.product.slug}`)}><T size={13.5} tone="muted">{[r.user?.name, tx(r.product?.title, locale)].filter(Boolean).join(' · ')}</T></Tap>
          <TextLink onPress={() => attempt(async () => { await post(`/admin/reviews/${r._id}/visibility`, { hidden: !r.hidden }); await list.reload(); })}>{r.hidden ? t('unhide') : t('hide')}</TextLink>
        </Card>
      )}
    />
  );
}
export default gated(AdminReviews);

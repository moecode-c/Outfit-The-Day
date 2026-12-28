import { firstImage, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, post, qs } from '@/lib/api';
import { useAction, usePages } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { gated } from '@/panel/gate';
import { Buttons, ListPage } from '@/panel/kit';
import { ProductStatus } from '@/shop/status';
import { Button, Card, ErrorText, Img, Price, ReasonSheet, T, Tap } from '@/ui';

function AdminProducts() {
  const t = useTranslations('admin');
  const ts = useTranslations('seller');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const [status, setStatus] = useState('PENDING');
  const [q, setQ] = useState('');
  const [rejecting, setRejecting] = useState<any>(null);
  const [acting, setActing] = useState('');
  const list = usePages<any>((page) => api(`/admin/products${qs({ status, page, q })}`), [status, q]);
  const act = useAction();
  const go = (p: any, action: string, body: any = {}) => {
    setActing(p._id);
    void act.run(async () => { await post(`/admin/products/${p._id}/${action}`, body); setRejecting(null); await list.reload(); });
  };
  const btn = (p: any, action: string, solid = false) => <Button size="sm" variant={solid ? 'solid' : 'outline'} loading={act.busy && acting === p._id && !rejecting} onPress={() => go(p, action)}>{t(action)}</Button>;
  return (
    <>
      <ListPage
        title={t('products')} back={false} image list={list} tab={status} onTab={setStatus} q={q} onSearch={setQ} search={tc('search')}
        tabs={[...['PENDING', 'LIVE', 'REJECTED', 'HIDDEN', 'DRAFT'].map((s) => ({ value: s, label: ts(`productStatus.${s}`) })), { value: '', label: tc('all') }]}
        row={(p) => (
          <Card>
            <Tap onPress={() => router.push(`/p/${p.slug}`)} style={{ flexDirection: 'row', gap: 16 }}>
              <Img src={firstImage(p)} w={84} ratio={3 / 4} />
              <View style={{ flex: 1, gap: 5 }}>
                <T size={15} numberOfLines={2}>{tx(p.title, locale)}</T>
                <T size={13} tone="muted" numberOfLines={1}>{[tx(p.seller?.storeName, locale), tx(p.category?.name, locale)].filter(Boolean).join(' · ')}</T>
                <T size={12.5} tone="muted">{ta('productMeta', { colors: p.colors.length, variants: p.variants.length, photos: p.colors.reduce((n: number, c: any) => n + c.images.length, 0) })}</T>
                <Price price={p.effectivePrice ?? p.price} />
                <ProductStatus s={p.status} />
              </View>
            </Tap>
            {!!p.statusReason && p.statusReason !== 'ADMIN' && <T size={13} tone="muted">{p.statusReason}</T>}
            {acting === p._id && !rejecting && <ErrorText error={act.error} />}
            <Buttons>
              {['PENDING', 'REJECTED'].includes(p.status) && btn(p, 'approve', true)}
              {p.status === 'PENDING' && <Button size="sm" variant="outline" onPress={() => { act.reset(); setRejecting(p); }}>{t('reject')}</Button>}
              {p.status === 'LIVE' && btn(p, 'hide')}
              {p.status === 'HIDDEN' && p.statusReason === 'ADMIN' && btn(p, 'unhide')}
            </Buttons>
          </Card>
        )}
      />
      <ReasonSheet open={!!rejecting} title={t('reject')} onClose={() => setRejecting(null)} busy={act.busy} error={act.error} onSubmit={(reason) => go(rejecting, 'reject', { reason })} />
    </>
  );
}
export default gated(AdminProducts);

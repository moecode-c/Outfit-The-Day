'use client';
import { useLocale, useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { DiscountPanel, ProductEditor } from '@/components/seller/ProductEditor';
import { PageTitle } from '@/components/shop/PanelShell';
import { Button, ErrorText, Loading, useAction, useLoad } from '@/components/ui';
import { Link } from '@/i18n/routing';
import { api, patch } from '@/lib/api';
import { tx } from '@/lib/format';

export default function EditProduct() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('seller');
  const locale = useLocale();
  const { data: p, loading, reload, error: loadError } = useLoad<any>(() => api(`/seller/products/${id}`), [id]);
  const vis = useAction();
  if (loadError && !p) return <ErrorText error={loadError} />;
  if (loading && !p) return <Loading />;
  if (!p) return null;
  return (
    <>
      <PageTitle
        actions={
          <>
            {['LIVE', 'HIDDEN'].includes(p.status) && p.statusReason !== 'ADMIN' && (
              <Button size="sm" variant="outline" loading={vis.busy} onClick={() => vis.run(async () => { await patch(`/seller/products/${id}/visibility`, { hidden: p.status === 'LIVE' }); reload(); })}>
                {p.status === 'LIVE' ? t('hide') : t('unhide')}
              </Button>
            )}
            <Link href={`/p/${p.slug}`} target="_blank" className="label self-center underline underline-offset-4">↗</Link>
          </>
        }
      >
        {tx(p.title, locale) || t('editProduct')}
      </PageTitle>
      <ErrorText error={vis.error} />
      {/* Not keyed by updatedAt: saving the discount or hiding the product would throw away unsaved edits. */}
      <ProductEditor key={p._id} product={p} onSaved={reload} />
      <div className="max-w-4xl"><DiscountPanel key={'d' + p.updatedAt} product={p} onSaved={reload} /></div>
    </>
  );
}

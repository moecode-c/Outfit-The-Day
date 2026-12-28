import { useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { api, patch } from '@/lib/api';
import { useAction, useLoad } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { DiscountPanel, ProductEditor } from '@/panel/product-editor';
import { Button, ErrorText, IconButton, Screen } from '@/ui';

export default function EditProduct() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('seller');
  const router = useRouter();
  const q = useLoad<any>(() => api(`/seller/products/${id}`), [id], { focus: false });
  const vis = useAction();
  const p = q.data;
  if (!p) return <Screen load={q} fallback="/seller/products" />;
  return (
    // Not keyed by updatedAt: saving the discount or hiding the product would throw away unsaved edits.
    <ProductEditor
      key={p._id}
      product={p}
      onSaved={() => void q.reload()}
      right={<IconButton name="eye" label={t('viewStore')} onPress={() => router.push(`/p/${p.slug}`)} />}
      extra={
        <>
          <DiscountPanel key={`d${p.updatedAt}`} product={p} onSaved={() => void q.reload()} />
          {['LIVE', 'HIDDEN'].includes(p.status) && p.statusReason !== 'ADMIN' && (
            <View style={{ marginTop: 34, gap: 12 }}>
              <ErrorText error={vis.error} />
              <Button full variant="outline" loading={vis.busy} onPress={() => void vis.run(async () => { await patch(`/seller/products/${id}/visibility`, { hidden: p.status === 'LIVE' }); await q.reload(); })}>{p.status === 'LIVE' ? t('hide') : t('unhide')}</Button>
            </View>
          )}
        </>
      }
    />
  );
}

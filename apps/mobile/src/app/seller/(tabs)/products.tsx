import { firstImage, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { api, del, patch, qs } from '@/lib/api';
import { useAction, useAttempt, usePages } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { egpInput, fromEgp, ListPage } from '@/panel/kit';
import { Swatch } from '@/shop/filters';
import { ProductStatus } from '@/shop/status';
import { Button, Card, confirm, ErrorText, hair, IconButton, Img, Input, Price, Sheet, T, TextLink, toast } from '@/ui';

export default function SellerProducts() {
  const t = useTranslations('seller');
  const tc = useTranslations('common');
  const locale = useLocale();
  const router = useRouter();
  const attempt = useAttempt();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [stockFor, setStockFor] = useState<any>(null);
  const list = usePages<any>((page) => api<any>(`/seller/products${qs({ page, status, q })}`).then((d) => ({ ...d, items: d.items.filter((p: any) => p.statusReason !== 'DELETED') })), [status, q]);
  return (
    <>
      <ListPage
        title={t('products')} back={false} image list={list} tab={status} onTab={setStatus} q={q} onSearch={setQ} search={tc('search')}
        right={<IconButton name="plus" label={t('newProduct')} onPress={() => router.push('/seller/products/new')} testID="new-product" />}
        tabs={[{ value: '', label: tc('all') }, ...['LIVE', 'PENDING', 'DRAFT', 'REJECTED', 'HIDDEN'].map((s) => ({ value: s, label: t(`productStatus.${s}`) }))]}
        row={(p) => (
          <Card onPress={() => router.push(`/seller/products/${p._id}`)} style={{ flexDirection: 'row', gap: 16, padding: 12 }}>
            <Img src={firstImage(p)} w={84} ratio={3 / 4} />
            <View style={{ flex: 1, gap: 6 }}>
              <T size={15} numberOfLines={2}>{tx(p.title, locale)}</T>
              <Price price={p.effectivePrice ?? p.price} original={p.onSale ? p.price : undefined} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><ProductStatus s={p.status} /><T size={13} tone={p.totalStock === 0 ? 'danger' : 'muted'}>{t('stock')}: {p.totalStock}</T></View>
              {p.status === 'REJECTED' && !!p.statusReason && <T size={12.5} tone="danger">{p.statusReason}</T>}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 14, marginTop: 4 }}>
                <TextLink onPress={() => setStockFor(p)}>{t('quickStock')}</TextLink>
                <TextLink tone="muted" onPress={() => attempt(async () => { if (await confirm(`${tc('delete')}?`, { text: tx(p.title, locale), yes: tc('delete'), no: tc('cancel') })) { await del(`/seller/products/${p._id}`); await list.reload(); } })}>{tc('delete')}</TextLink>
              </View>
            </View>
          </Card>
        )}
      />
      {stockFor && <QuickStock p={stockFor} onClose={() => setStockFor(null)} onSaved={() => { setStockFor(null); void list.reload(); }} />}
    </>
  );
}

function QuickStock({ p, onClose, onSaved }: { p: any; onClose: () => void; onSaved: () => void }) {
  const t = useTranslations('seller');
  const tc = useTranslations('common');
  const locale = useLocale();
  const c = useColors();
  const [price, setPrice] = useState(egpInput(p.price));
  const [rows, setRows] = useState<any[]>(p.variants.map((v: any) => ({ id: v._id, stock: String(v.stock), prevStock: v.stock, size: v.size, color: p.colors.find((x: any) => x._id === v.color) })));
  const { busy, error, run } = useAction();
  return (
    <Sheet open tall onClose={onClose} title={t('quickStock')} footer={<Button full loading={busy} onPress={() => void run(async () => { await patch(`/seller/products/${p._id}/stock`, { price: fromEgp(price) ?? undefined, variants: rows.map((r) => ({ id: r.id, stock: Number(r.stock) || 0, prevStock: r.prevStock })) }); toast(tc('done')); onSaved(); })}>{tc('save')}</Button>}>
      <View style={{ gap: 18, paddingBottom: 24 }}>
        <T>{tx(p.title, locale)}</T>
        <Input label={t('basePrice')} number="decimal" dir="ltr" value={price} onChangeText={setPrice} />
        <View>
          {rows.map((r, i) => (
            <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: hair, borderColor: c.line }}>
              <Swatch hex={r.color?.hex} size={24} />
              <T size={14.5} style={{ flex: 1 }}>{tx(r.color?.name, locale)} · {r.size}</T>
              <View style={{ width: 90 }}><Input box number accessibilityLabel={`${t('stock')} ${r.size}`} value={r.stock} onChangeText={(stock) => setRows(rows.map((x, k) => (k === i ? { ...x, stock } : x)))} selectTextOnFocus /></View>
            </View>
          ))}
        </View>
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}

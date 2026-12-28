import { date, tx } from '@otd/shared';
import { ScrollView, View } from 'react-native';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { FileLink, Img, T } from '@/ui';

/** What happened to an order, newest first. */
export function History({ events }: { events: any[] }) {
  const to = useTranslations('orders');
  const locale = useLocale();
  const c = useColors();
  return (
    <View>
      {[...events].reverse().map((e, k, all) => (
        <View key={k} style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ alignItems: 'center', width: 9 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, marginTop: 7, backgroundColor: k ? c.subtle : c.ink }} />
            {k < all.length - 1 && <View style={{ flex: 1, width: 1, backgroundColor: c.line, marginTop: 5 }} />}
          </View>
          <View style={{ flex: 1, paddingBottom: 18 }}>
            <T size={14.5}>{to.has(`status.${e.status}`) ? to(`status.${e.status}`) : e.status}</T>
            {!!e.by?.name && <T size={13} tone="muted">{e.by.name}</T>}
            {!!e.note && <T size={13.5} tone="muted">{e.note}</T>}
            <T size={12.5} tone="muted">{date(e.at, locale, true)}</T>
          </View>
        </View>
      ))}
    </View>
  );
}

/** What was sent back, with its photos. Also used by the admin's returns. */
export function ReturnBody({ r }: { r: any }) {
  const locale = useLocale();
  const ta = useTranslations('app');
  const items = r.items.map((ri: any) => ({ ...r.subOrder?.items?.find((i: any) => String(i._id) === String(ri.item)), qty: ri.qty }));
  return (
    <>
      {!!r.details && <T size={14}>“{r.details}”</T>}
      {items.map((i: any, k: number) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {!!i.image && <Img src={i.image} w={44} ratio={3 / 4} />}
          <T size={14} style={{ flex: 1 }}>{tx(i.title, locale)} · {i.size} ×{i.qty}</T>
        </View>
      ))}
      {!!r.photos?.length && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 18 }}>{r.photos.map((p: string, k: number) => <FileLink key={p} path={p} icon="image">{`${ta('photo')} ${k + 1}`}</FileLink>)}</ScrollView>}
    </>
  );
}

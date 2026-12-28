import { money } from '@otd/shared';
import { useContext, useState } from 'react';
import { ActivityIndicator, FlatList, type StyleProp, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePages } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { GUTTER, useColors } from '@/lib/theme';
import { Failed, Header, HEADER, ListSkeleton, PageTitle, Refresh, SearchInput, T, Tabs, tick } from '@/ui';
import { BottomSpace } from '@/ui/screen';

export { egpInput, fromEgp } from './money';

export const ORDER_TABS = ['', 'AWAITING_PAYMENT', 'PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED', 'RETURN_REQUESTED', 'RETURNED', 'CANCELLED'];

/** Lists the server sends whole, in the shape of the ones it sends in pages. */
export const whole = (p: Promise<any[]>) => p.then((items) => ({ items, page: 1, pages: 1, total: items.length }));

/** A panel's list: tabs, a search, and cards that keep coming as you scroll. */
export function ListPage({ title, back, fallback, right, tabs, tab, onTab, search, q = '', onSearch, note, list, row, image, cols = 1, footer }: {
  title: string; back?: boolean; fallback?: string; right?: React.ReactNode;
  tabs?: { value: string; label: string }[]; tab?: string; onTab?: (v: string) => void;
  search?: string; q?: string; onSearch?: (v: string) => void; note?: React.ReactNode;
  list: ReturnType<typeof usePages<any>>; row: (x: any, i: number) => React.ReactNode; image?: boolean; cols?: number; footer?: React.ReactNode;
}) {
  const c = useColors();
  const tc = useTranslations('common');
  const insets = useSafeAreaInsets();
  const inTabs = useContext(BottomSpace);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const waiting = list.loading; // another tab: its own rows, never the last one's
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <AnimatedList
        key={cols}
        data={waiting ? [] : list.items}
        keyExtractor={(x: any) => x._id}
        numColumns={cols}
        columnWrapperStyle={cols > 1 ? { gap: 12 } : undefined}
        renderItem={({ item, index }: any) => <View style={cols > 1 ? { width: '48%' } : undefined}>{row(item, index)}</View>}
        ItemSeparatorComponent={Gap}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onEndReached={() => void list.loadMore()}
        onEndReachedThreshold={0.6}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        refreshControl={<Refresh refreshing={list.refreshing} onRefresh={() => void list.refresh()} />}
        contentContainerStyle={{ paddingTop: insets.top + HEADER + 6, paddingHorizontal: GUTTER, paddingBottom: (inTabs || insets.bottom) + 40 }}
        ListHeaderComponent={
          <View>
            <PageTitle>{title}</PageTitle>
            {tabs && <Tabs value={tab ?? ''} onChange={onTab!} options={tabs} />}
            {search && <View style={{ marginBottom: 20 }}><SearchInput value={q} onSearch={onSearch!} placeholder={search} /></View>}
            {note}
          </View>
        }
        ListEmptyComponent={waiting ? <ListSkeleton image={image} /> : list.error && !list.data ? <Failed error={list.error} onRetry={list.retry} /> : <T tone="muted" center style={{ paddingVertical: 70 }}>{tc('empty')}</T>}
        ListFooterComponent={<>{list.loadingMore ? <ActivityIndicator color={c.ink} style={{ marginTop: 26 }} /> : null}{!waiting && footer}</>}
      />
      <Header title={title} y={y} back={back} fallback={fallback} right={right} />
    </View>
  );
}
const AnimatedList = Animated.createAnimatedComponent(FlatList) as any;
const Gap = () => <View style={{ height: 12 }} />;

/** Daily sales. Touching a bar names it, as hovering does on the website. */
export function BarChart({ data, days = 30 }: { data: { _id: string; total: number; orders: number }[]; days?: number }) {
  const locale = useLocale();
  const c = useColors();
  const [w, setW] = useState(0);
  const [on, setOn] = useState<number | null>(null);
  const [now] = useState(() => Date.now());
  const map = new Map(data.map((d) => [d._id, d]));
  const series = Array.from({ length: days }, (_, i) => {
    const key = cairoDay(new Date(now - (days - 1 - i) * 86_400_000));
    return { key, total: map.get(key)?.total ?? 0, orders: map.get(key)?.orders ?? 0 };
  });
  const max = Math.max(1, ...series.map((s) => s.total));
  const sum = series.reduce((n, s) => n + s.total, 0);
  const at = (x: number) => {
    const i = Math.max(0, Math.min(days - 1, Math.floor((x / Math.max(1, w)) * days)));
    if (i !== on) {
      setOn(i);
      tick();
    }
  };
  const h = on != null ? series[on] : null;
  return (
    <View style={{ gap: 14 }}>
      <T size={14} tone="muted">{h ? `${h.key} · ${money(h.total, locale)} · ${h.orders}` : money(sum, locale)}</T>
      <View
        onLayout={(e) => setW(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={(e) => at(e.nativeEvent.locationX)}
        onResponderMove={(e) => at(e.nativeEvent.locationX)}
        style={{ flexDirection: 'row', alignItems: 'flex-end', height: 150, gap: 3, direction: 'ltr' }}
      >
        {series.map((s, i) => <View key={s.key} pointerEvents="none" style={{ flex: 1, height: `${Math.max(2, (s.total / max) * 100)}%`, backgroundColor: s.total ? c.ink : c.line, opacity: on == null || on === i || !s.total ? 1 : 0.35 }} />)}
      </View>
    </View>
  );
}
/** The shop's day, wherever the phone is. Not every phone's Intl knows time zones, so there is a way round it. */
export function cairoDay(d: Date) {
  try {
    const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d);
    const v = (k: string) => p.find((x) => x.type === k)?.value;
    return `${v('year')}-${v('month')}-${v('day')}`;
  } catch {
    return new Date(d.getTime() + 2 * 3_600_000).toISOString().slice(0, 10);
  }
}

export const Row = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 14, rowGap: 4 }, style]}>{children}</View>;
export const Buttons = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>{children}</View>;

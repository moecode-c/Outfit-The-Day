import { tx } from '@otd/shared';
import { FlashList } from '@shopify/flash-list';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, qs } from '@/lib/api';
import { usePages } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { GUTTER, useColors } from '@/lib/theme';
import { Button, Display, Empty, Failed, Header, HEADER, Label, OptionSheet, Refresh, Spinner, T, Tap } from '@/ui';
import type { Cat } from './data';
import { activeCount, cleared, FilterSheet, type Params, Toolbar, TOOLBAR, useSortOptions, withParam } from './filters';
import { GridSkeleton, ProductCard } from './product-card';

const AnimatedList = Animated.createAnimatedComponent(FlashList) as unknown as typeof FlashList;

export type ListingProps = {
  title: string;
  kicker?: string;
  /** Filters this page always has (its department, its brand…). */
  fixed?: Params;
  initial?: Params;
  chips?: Cat[];
  right?: React.ReactNode;
  /** Replaces the headline, e.g. a brand's cover photo; `coverHeight` is where the header turns solid. */
  cover?: React.ReactNode;
  coverHeight?: number;
  footer?: React.ReactNode;
  hideSeller?: boolean;
  /** Where the products come from; the brand page wraps them in its own answer. */
  load?: (query: string) => Promise<any>;
  onData?: (d: any) => void;
};

/** Every list of products: headline, category chips, a filter strip that stays, and an endless grid. */
export function Listing({ title, kicker, fixed, initial, chips, right, cover, coverHeight, footer, hideSeller, load }: ListingProps) {
  const t = useTranslations('shop');
  const ta = useTranslations('app');
  const locale = useLocale();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [params, setParams] = useState<Params>(initial ?? {});
  const [sheet, setSheet] = useState<'filters' | 'sort' | null>(null);
  const [headH, setHeadH] = useState(0);
  const list = useRef<any>(null);
  const sorts = useSortOptions();
  const query = { ...params, ...fixed, ...(params.category ? { category: params.category } : {}) };
  const key = JSON.stringify(query);
  const p = usePages<any>((page) => (load ?? ((x) => api(`/products${x}`)))(qs({ ...query, limit: 24, page })), [key]);
  const facets = p.data?.facets;

  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const top = insets.top + HEADER;
  const start = cover ? headH : top + headH; // where the strip sits before scrolling
  const stick = useAnimatedStyle(() => ({ transform: [{ translateY: Math.max(top, start - y.value) }] }));

  const change = (next: Params) => {
    setParams(next);
    // Back to the first row, not to the headline, so the strip does not jump.
    if (y.value > start - top) list.current?.scrollToOffset({ offset: Math.max(0, start - top), animated: false });
  };
  const w = (width - 2) / 2;
  const waiting = p.loading && !p.data;

  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <AnimatedList
        ref={list}
        data={p.items}
        numColumns={2}
        keyExtractor={(x: any) => x._id}
        onScroll={onScroll as any}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        onEndReached={() => void p.loadMore()}
        onEndReachedThreshold={0.8}
        refreshControl={<Refresh refreshing={p.refreshing} onRefresh={() => void p.refresh()} />}
        renderItem={({ item, index }: any) => (
          <View style={{ width: w, marginStart: index % 2 ? 2 : 0, marginBottom: 30, opacity: p.loading ? 0.45 : 1 }}>
            <ProductCard p={item} w={w} pad={12} />
          </View>
        )}
        ListHeaderComponent={
          <View style={{ paddingTop: cover ? 0 : top, paddingBottom: TOOLBAR + 2 }}>
            <View onLayout={(e) => setHeadH(Math.round(e.nativeEvent.layout.height))}>
              {cover ?? (
                <View style={{ paddingHorizontal: GUTTER, paddingTop: 6, paddingBottom: 20, gap: 6 }}>
                  {kicker ? <Label tone="muted">{kicker}</Label> : null}
                  <Display size={44} accessibilityRole="header">{title}</Display>
                </View>
              )}
              {chips && chips.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chips}>
                  {chips.map((x) => {
                    const on = params.category === x.slug;
                    return (
                      <Tap key={x._id} haptic onPress={() => change(withParam(params, { category: on ? null : x.slug }))} accessibilityState={{ selected: on }} style={[s.chip, { borderColor: on ? c.ink : c.line, backgroundColor: on ? c.ink : 'transparent' }]}>
                        <T size={13} tone={on ? 'canvas' : 'ink'}>{tx(x.name, locale)}</T>
                      </Tap>
                    );
                  })}
                </ScrollView>
              )}
            </View>
          </View>
        }
        ListEmptyComponent={
          waiting ? <GridSkeleton /> : p.error && !p.data ? <Failed error={p.error} onRetry={p.retry} /> : (
            <Empty icon="search" action={activeCount(params) > 0 ? <Button variant="outline" onPress={() => change(cleared(params))}>{t('clear')}</Button> : undefined}>{t('noResults')}</Empty>
          )
        }
        ListFooterComponent={
          <View style={{ paddingBottom: insets.bottom + 40, paddingTop: 10 }}>
            {p.loadingMore ? <Spinner /> : p.items.length > 8 && !p.hasMore ? <Label tone="subtle" center>{ta('ends')}</Label> : null}
            {!p.hasMore && !waiting && footer}
          </View>
        }
      />
      {headH > 0 && (
        <Animated.View style={[s.stick, stick]}>
          <Toolbar params={params} total={p.error && !p.data ? null : p.total} loading={p.loading} onFilters={() => setSheet('filters')} onSort={() => setSheet('sort')} />
        </Animated.View>
      )}
      <Header title={title} y={y} over={cover ? (coverHeight ?? 300) - top : undefined} right={right} />
      <FilterSheet open={sheet === 'filters'} onClose={() => setSheet(null)} params={params} onChange={change} facets={facets} total={p.total} hideSeller={hideSeller} />
      <OptionSheet open={sheet === 'sort'} onClose={() => setSheet(null)} title={t('sort')} options={sorts} value={params.sort ?? 'newest'} onChange={(v) => { setSheet(null); change(withParam(params, { sort: v })); }} />
    </View>
  );
}

const s = StyleSheet.create({
  stick: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5 },
  chips: { paddingHorizontal: GUTTER, gap: 8, paddingBottom: 18 },
  chip: { borderWidth: 1, paddingHorizontal: 14, minHeight: 38, justifyContent: 'center' },
});

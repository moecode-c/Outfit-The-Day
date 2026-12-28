import { useRouter } from 'expo-router';
import { createContext, useContext } from 'react';
import { Platform, RefreshControl, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAwareScrollView, KeyboardStickyView } from 'react-native-keyboard-controller';
import Animated, { type SharedValue, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, interpolate, Extrapolation } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from '@/lib/i18n';
import { GUTTER, useColors } from '@/lib/theme';
import { Failed, hair, IconButton, ListSkeleton } from './core';
import { Display, Label } from './text';

export const HEADER = 52;
export const TABBAR = 58;

/** How much a tab bar covers at the bottom of the screens inside it. */
export const BottomSpace = createContext(0);

/** Goes back, or home when the screen was opened from a link and there is nothing behind it. */
export function useBack(fallback = '/') {
  const router = useRouter();
  return () => (router.canGoBack() ? router.back() : router.replace(fallback as never));
}

export function Header({ title, y, right, left, over, back = true, always, fallback }: { title?: string; y?: SharedValue<number>; right?: React.ReactNode; left?: React.ReactNode; /** Sits on a photo: white until the page scrolls. */ over?: number; back?: boolean; always?: boolean; fallback?: string }) {
  const c = useColors();
  const t = useTranslations('common');
  const insets = useSafeAreaInsets();
  const goBack = useBack(fallback);
  const zero = useSharedValue(0);
  const pos = y ?? zero;
  const from = over ?? 30;
  const bg = useAnimatedStyle(() => ({ opacity: over ? interpolate(pos.value, [from - 60, from], [0, 1], Extrapolation.CLAMP) : 1 }));
  const line = useAnimatedStyle(() => ({ opacity: interpolate(pos.value, [from, from + 24], [0, 1], Extrapolation.CLAMP) }));
  const name = useAnimatedStyle(() => ({ opacity: always ? 1 : interpolate(pos.value, [from + 6, from + 34], [0, 1], Extrapolation.CLAMP) }));
  return (
    <View style={[s.header, { paddingTop: insets.top, height: insets.top + HEADER }]} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.canvas }, bg]} pointerEvents="none" />
      <Animated.View style={[s.headerLine, { backgroundColor: c.line }, line]} pointerEvents="none" />
      <View style={s.side}>{left ?? (back ? <IconButton name="back" label={t('back')} onPress={goBack} testID="back" /> : null)}</View>
      <Animated.View style={[s.title, name]} pointerEvents="none">
        <Label center numberOfLines={1} size={11.5}>{title}</Label>
      </Animated.View>
      <View style={[s.side, { justifyContent: 'flex-end' }]}>{right}</View>
    </View>
  );
}

type Loadable = { data: unknown; error: any; loading: boolean; refreshing: boolean; refresh: () => void; retry: () => void };

export type ScreenProps = {
  title?: string;
  /** Large headline at the top of the page; the header takes it over once it scrolls away. */
  large?: React.ReactNode;
  children?: React.ReactNode;
  right?: React.ReactNode;
  back?: boolean;
  fallback?: string;
  /** Buttons that stay at the bottom, above the keyboard. */
  footer?: React.ReactNode;
  /** The request this page is made of: shows its placeholder, its error, and pull-to-refresh. */
  load?: Loadable;
  skeleton?: React.ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
};

const ScrollCtx = createContext<SharedValue<number> | null>(null);
export const useScrollY = () => useContext(ScrollCtx);

/** The frame of an ordinary page. */
export function Screen({ title, large, children, right, back, fallback, footer, load, skeleton, contentStyle }: ScreenProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const tabs = useContext(BottomSpace);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });
  const bottom = tabs || insets.bottom;
  const waiting = load && !load.data && load.loading;
  const failed = load && !load.data && !load.loading && load.error;
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas }}>
      <AwareScroll
        onScroll={onScroll}
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        bottomOffset={footer ? 110 : 40}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[{ paddingTop: insets.top + HEADER + 6, paddingBottom: (footer ? 24 : bottom) + 36, paddingHorizontal: GUTTER, flexGrow: 1 }, contentStyle]}
        refreshControl={load ? <Refresh refreshing={load.refreshing} onRefresh={load.refresh} /> : undefined}
      >
        <ScrollCtx.Provider value={y}>
          {large ? typeof large === 'string' ? <PageTitle>{large}</PageTitle> : large : null}
          {waiting ? (skeleton ?? <ListSkeleton />) : failed ? <Failed error={load.error} onRetry={load.retry} /> : children}
        </ScrollCtx.Provider>
      </AwareScroll>
      <Header title={title ?? (typeof large === 'string' ? large : undefined)} always={!large} y={y} right={right} back={back} fallback={fallback} />
      {footer && !waiting && !failed && <Footer bottom={bottom}>{footer}</Footer>}
    </View>
  );
}

export function Footer({ children, bottom }: { children: React.ReactNode; bottom: number }) {
  const c = useColors();
  return (
    <KeyboardStickyView offset={{ closed: 0, opened: bottom }}>
      <View style={{ backgroundColor: c.canvas, borderTopWidth: hair, borderColor: c.line, paddingHorizontal: GUTTER, paddingTop: 12, paddingBottom: bottom + 12 }}>{children}</View>
    </KeyboardStickyView>
  );
}

const AwareScroll = Animated.createAnimatedComponent(KeyboardAwareScrollView);

export function Refresh(p: { refreshing: boolean; onRefresh: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return <RefreshControl {...p} tintColor={c.ink} colors={[c.ink]} progressBackgroundColor={c.canvas} progressViewOffset={Platform.OS === 'android' ? insets.top + HEADER : insets.top} />;
}

export const PageTitle = ({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) => (
  <View style={{ marginTop: 4, marginBottom: 24, gap: 6 }}>
    <Display size={36} accessibilityRole="header">{children}</Display>
    {sub}
  </View>
);

const s = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, zIndex: 10 },
  headerLine: { position: 'absolute', bottom: 0, left: 0, right: 0, height: hair },
  side: { flexDirection: 'row', alignItems: 'center', minWidth: 88 },
  title: { position: 'absolute', start: 104, end: 104, bottom: 0, height: HEADER, justifyContent: 'center' },
});

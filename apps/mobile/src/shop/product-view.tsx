import { sortSizes, tx } from '@otd/shared';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { FlatList, Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { FadeIn, type SharedValue, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocale, useTranslations } from '@/lib/i18n';
import { MAX_QTY } from '@/lib/store';
import { useColors } from '@/lib/theme';
import { hair, Icon, IconButton, Img, Label, Sheet, T, Tap } from '@/ui';

/* ───────── What is being bought ───────── */
export function useSelection(p: any) {
  const [colorId, setColorId] = useState<string>(p.colors[0]?._id);
  const [size, setSizeRaw] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const color = p.colors.find((c: any) => c._id === colorId) ?? p.colors[0];
  const variants: any[] = useMemo(() => p.variants.filter((v: any) => v.color === color?._id).sort((a: any, b: any) => sortSizes(a.size, b.size)), [p, color]);
  const single = variants.length === 1;
  const variant = single ? variants[0] : variants.find((v) => v.size === size);
  const shown = variant ?? variants.find((v) => v.stock > 0) ?? variants[0];
  return {
    color, variants, single, variant, shown, size, qty, setQty,
    soldOut: variants.every((v) => v.stock <= 0),
    max: Math.max(1, Math.min(MAX_QTY, variant?.stock ?? MAX_QTY)),
    pct: shown?.onSale ? Math.round((1 - shown.price / shown.original) * 100) : 0,
    setSize: (x: string) => { setSizeRaw(x); setQty(1); },
    setColor: (id: string) => { setColorId(id); setSizeRaw(null); setQty(1); },
  };
}

/* ───────── Gallery ───────── */
const page = (x: number, w: number, n: number) => Math.max(0, Math.min(n - 1, Math.round(x / w)));

/** Swipe through the photos; the hairline underneath shows how far along you are. */
export function Gallery({ images, y, height, onIndex }: { images: string[]; y?: SharedValue<number>; height: number; onIndex?: (i: number) => void }) {
  const { width } = useWindowDimensions();
  const t = useTranslations('app');
  const [i, setI] = useState(0);
  const [zoom, setZoom] = useState(false);
  const n = Math.max(1, images.length);
  const still = useSharedValue(0);
  const pos = y ?? still;
  const drift = useAnimatedStyle(() => ({ transform: [{ translateY: pos.value > 0 ? pos.value * 0.25 : 0 }, { scale: pos.value < 0 ? 1 - pos.value / height : 1 }] }));
  const bar = useAnimatedStyle(() => ({ transform: [{ translateX: withTiming((i * width) / n, { duration: 260 }) }] }));
  return (
    <View style={{ height, overflow: 'hidden' }}>
      <Animated.View style={drift}>
        {/* Always left to right, in Arabic too: the photos have no reading direction and the maths stays simple. */}
        <FlatList
          style={{ direction: 'ltr' }}
          data={images}
          keyExtractor={(x, k) => x + k}
          horizontal
          pagingEnabled
          initialNumToRender={2}
          windowSize={3}
          showsHorizontalScrollIndicator={false}
          getItemLayout={(_, k) => ({ length: width, offset: width * k, index: k })}
          scrollEventThrottle={16}
          onScroll={(e) => {
            const k = page(e.nativeEvent.contentOffset.x, width, n);
            if (k !== i) {
              setI(k);
              onIndex?.(k);
            }
          }}
          renderItem={({ item, index }) => (
            <Tap scale={1} dim={1} onPress={() => setZoom(true)} accessibilityLabel={`${t('photo')} ${index + 1} / ${n}. ${t('tapZoom')}`}>
              <Img src={item} w={width} style={{ height }} priority={index ? 'normal' : 'high'} />
            </Tap>
          )}
        />
      </Animated.View>
      {n > 1 && (
        <View style={s.track} pointerEvents="none">
          <Animated.View style={[{ width: width / n, height: 2, backgroundColor: '#0a0a0a' }, bar]} />
        </View>
      )}
      <Zoom open={zoom} images={images} start={i} onClose={() => setZoom(false)} />
    </View>
  );
}

function Zoom({ open, images, start, onClose }: { open: boolean; images: string[]; start: number; onClose: () => void }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const t = useTranslations('nav');
  const [i, setI] = useState(start);
  const [locked, setLocked] = useState(false);
  if (!open) return null;
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} onShow={() => setI(start)} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#ffffff' }}>
        <FlatList
          style={{ direction: 'ltr' }}
          data={images}
          keyExtractor={(x, k) => x + k}
          horizontal
          pagingEnabled
          scrollEnabled={!locked}
          initialScrollIndex={start}
          getItemLayout={(_, k) => ({ length: width, offset: width * k, index: k })}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={(e) => setI(page(e.nativeEvent.contentOffset.x, width, images.length))}
          renderItem={({ item }) => <Zoomable src={item} w={width} h={height} onLock={setLocked} />}
        />
        <View style={{ position: 'absolute', top: insets.top + 4, right: 8 }}>
          <IconButton name="close" color="#0a0a0a" label={t('close')} onPress={onClose} testID="zoom-close" />
        </View>
        <View style={{ position: 'absolute', bottom: insets.bottom + 18, left: 0, right: 0 }} pointerEvents="none">
          <Label center style={{ color: '#0a0a0a' }}>{i + 1} / {images.length}</Label>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

function Zoomable({ src, w, h, onLock }: { src: string; w: number; h: number; onLock: (v: boolean) => void }) {
  const scale = useSharedValue(1);
  const base = useSharedValue(1);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const bx = useSharedValue(0);
  const by = useSharedValue(0);
  const [zoomed, setZoomed] = useState(false);
  const settle = (z: number) => {
    setZoomed(z > 1);
    onLock(z > 1);
  };
  const reset = () => {
    scale.value = withTiming(1);
    x.value = withTiming(0);
    y.value = withTiming(0);
    base.value = 1;
    bx.value = 0;
    by.value = 0;
    settle(1);
  };
  const pinch = Gesture.Pinch()
    .runOnJS(true)
    .onUpdate((e) => {
      scale.value = Math.min(4, Math.max(0.9, base.value * e.scale));
    })
    .onEnd(() => {
      if (scale.value <= 1.05) reset();
      else {
        base.value = scale.value;
        settle(scale.value);
      }
    });
  const pan = Gesture.Pan()
    .runOnJS(true)
    .enabled(zoomed)
    .onUpdate((e) => {
      const mx = (w * (scale.value - 1)) / 2;
      const my = (h * (scale.value - 1)) / 2;
      x.value = Math.max(-mx, Math.min(mx, bx.value + e.translationX));
      y.value = Math.max(-my, Math.min(my, by.value + e.translationY));
    })
    .onEnd(() => {
      bx.value = x.value;
      by.value = y.value;
    });
  const twice = Gesture.Tap()
    .runOnJS(true)
    .numberOfTaps(2)
    .onEnd(() => {
      if (base.value > 1) return reset();
      scale.value = withTiming(2.4);
      base.value = 2.4;
      settle(2.4);
    });
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }] }));
  return (
    <GestureDetector gesture={Gesture.Race(twice, Gesture.Simultaneous(pinch, pan))}>
      <View style={{ width: w, height: h, overflow: 'hidden' }}>
        <Animated.View style={a}><Img src={src} w={800} contentFit="contain" style={{ width: w, height: h, backgroundColor: '#ffffff' }} /></Animated.View>
      </View>
    </GestureDetector>
  );
}

/* ───────── Pieces of the page ───────── */
export function SizeGrid({ variants, size, onPick }: { variants: any[]; size: string | null; onPick: (s: string) => void }) {
  const c = useColors();
  return (
    <View style={s.sizes}>
      {variants.map((v) => {
        const on = v.size === size;
        const out = v.stock <= 0;
        return (
          <Tap key={v._id} haptic disabled={out} onPress={() => onPick(v.size)} accessibilityLabel={v.size} accessibilityState={{ selected: on, disabled: out }} style={[s.size, { borderColor: on ? c.ink : c.line, backgroundColor: on ? c.ink : 'transparent' }]} testID={`size-${v.size}`}>
            <T size={14} tone={on ? 'canvas' : out ? 'subtle' : 'ink'} strike={out} center>{v.size}</T>
          </Tap>
        );
      })}
    </View>
  );
}

export function SizeGuideSheet({ guide, open, onClose }: { guide: any; open: boolean; onClose: () => void }) {
  const t = useTranslations('product');
  const locale = useLocale();
  const c = useColors();
  if (!guide) return null;
  return (
    <Sheet open={open} onClose={onClose} title={t('sizeGuide')}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
        <View style={{ flex: 1 }}>
          <View style={[s.gRow, { borderColor: c.ink, borderBottomWidth: 1 }]}>{guide.columns.map((x: string, i: number) => <View key={i} style={s.cell}><Label>{x}</Label></View>)}</View>
          {guide.rows.map((r: string[], i: number) => (
            <View key={i} style={[s.gRow, { borderColor: c.line, borderBottomWidth: hair }]}>{r.map((x, j) => <View key={j} style={s.cell}><T size={14} weight={j ? 400 : 600}>{x}</T></View>)}</View>
          ))}
        </View>
      </ScrollView>
      <T size={13} tone="muted" style={{ marginTop: 14, marginBottom: 10 }}>{[guide.unit, tx(guide.notes, locale)].filter(Boolean).join(' · ')}</T>
    </Sheet>
  );
}

export function Accordion({ title, children, open: first = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  const [open, setOpen] = useState(first);
  const c = useColors();
  return (
    <View style={{ borderBottomWidth: hair, borderColor: c.line }}>
      <Tap scale={1} dim={0.6} onPress={() => setOpen(!open)} accessibilityState={{ expanded: open }} style={s.acc}>
        <Label>{title}</Label>
        <Icon name={open ? 'minus' : 'plus'} size={16} />
      </Tap>
      {open && <Animated.View entering={FadeIn.duration(220)} style={{ paddingBottom: 22 }}>{children}</Animated.View>}
    </View>
  );
}

export function BrandLink({ seller }: { seller: any }) {
  const router = useRouter();
  const locale = useLocale();
  return <Tap onPress={() => router.push(`/brands/${seller?.slug}`)} hitSlop={8} style={{ alignSelf: 'flex-start' }}><Label tone="muted">{tx(seller?.storeName, locale)}</Label></Tap>;
}

const s = StyleSheet.create({
  track: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 2, backgroundColor: 'rgba(255,255,255,0.65)', direction: 'ltr' },
  sizes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  size: { minWidth: 64, flexGrow: 1, flexBasis: '21%', maxWidth: '23.4%', minHeight: 48, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  gRow: { flexDirection: 'row' },
  cell: { flex: 1, minWidth: 84, paddingVertical: 13, paddingEnd: 12 },
  acc: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 58 },
});

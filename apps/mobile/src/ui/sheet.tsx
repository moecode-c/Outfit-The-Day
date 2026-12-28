import { useCallback, useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReanimatedKeyboardAnimation } from 'react-native-keyboard-controller';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from '@/lib/i18n';
import { GUTTER, useColors } from '@/lib/theme';
import { Icon } from './icon';
import { Tap } from './tap';
import { Display } from './text';
import { Toaster } from './toast';

const EASE = Easing.bezier(0.22, 1, 0.36, 1);

export type SheetProps = {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Always (nearly) full height, for long forms. */
  tall?: boolean;
  /** The children scroll by themselves (a list). */
  bare?: boolean;
};

/** Everything that is a pop-up on the website is a bottom sheet here: drag it down or tap outside to dismiss. */
export function Sheet(props: SheetProps) {
  const { open } = props;
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  const gone = useCallback(() => setMounted(false), []);
  if (!mounted) return null;
  return <Body {...props} onGone={gone} />;
}

function Body({ open, onClose, title, children, footer, tall, bare, onGone }: SheetProps & { onGone: () => void }) {
  const c = useColors();
  const t = useTranslations('nav');
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const y = useSharedValue(height);
  const kb = useReanimatedKeyboardAnimation();
  const top = insets.top + 24;

  useEffect(() => {
    if (open) y.value = withTiming(0, { duration: 420, easing: EASE });
    else
      y.value = withTiming(height, { duration: 260, easing: Easing.in(Easing.quad) }, (done) => {
        if (done) runOnJS(onGone)();
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((e) => {
      y.value = Math.max(0, e.translationY);
    })
    .onEnd((e) => {
      if (e.translationY > 110 || e.velocityY > 900) runOnJS(onClose)();
      else y.value = withTiming(0, { duration: 260, easing: EASE });
    });

  const slide = useAnimatedStyle(() => {
    const k = Math.max(0, -kb.height.value);
    return { transform: [{ translateY: y.value }], maxHeight: height - top, paddingBottom: k > 0 ? k : 0 };
  });
  const fade = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, Math.max(0, y.value) / (height * 0.7)) }));
  const pad = { paddingBottom: insets.bottom + 20 };

  return (
    <Modal transparent visible animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View style={s.fill} accessibilityViewIsModal>
          <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: c.overlay }, fade]}>
            <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel={t('close')} />
          </Animated.View>
          <Animated.View style={[{ backgroundColor: c.canvas }, tall && { height: height - top }, slide]}>
            <GestureDetector gesture={pan}>
              <View collapsable={false}>
                <View style={[s.grab, { backgroundColor: c.line }]} />
                <View style={s.head}>
                  <View style={{ flex: 1 }}>{typeof title === 'string' ? <Display size={24} numberOfLines={2} accessibilityRole="header">{title}</Display> : title}</View>
                  <Tap onPress={onClose} hitSlop={14} accessibilityLabel={t('close')} testID="sheet-close">
                    <Icon name="close" size={20} />
                  </Tap>
                </View>
              </View>
            </GestureDetector>
            {bare ? (
              <View style={{ flexShrink: 1 }}>{children}</View>
            ) : (
              <ScrollView automaticallyAdjustKeyboardInsets style={{ flexShrink: 1 }} contentContainerStyle={[s.body, !footer && pad]} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                {children}
              </ScrollView>
            )}
            {footer && <View style={[s.foot, { borderColor: c.line, paddingBottom: insets.bottom + 14 }]}>{footer}</View>}
          </Animated.View>
          <Toaster bottom={24} />
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  grab: { width: 36, height: 3, alignSelf: 'center', marginTop: 10 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: GUTTER, paddingTop: 18, paddingBottom: 16 },
  body: { paddingHorizontal: GUTTER, paddingTop: 4 },
  foot: { paddingHorizontal: GUTTER, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
});

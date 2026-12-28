import * as Haptics from 'expo-haptics';
import { Pressable, type PressableProps, type StyleProp, StyleSheet, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

const A = Animated.createAnimatedComponent(Pressable);

/** A soft tick under the finger. Phones without a motor ignore it. */
export const tick = () => void Haptics.selectionAsync().catch(() => {});
export const success = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

export type TapProps = Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle>; scale?: number; dim?: number; haptic?: boolean };

/** Everything that can be tapped: it sinks a little under the finger, then springs back. */
export function Tap({ scale = 0.98, dim = 0.75, haptic, style, onPressIn, onPressOut, onPress, disabled, ...p }: TapProps) {
  const down = useSharedValue(0);
  const own = Number(StyleSheet.flatten(style)?.opacity ?? 1); // the animated opacity would otherwise hide a disabled button's
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: 1 - down.value * (1 - scale) }], opacity: own * (1 - down.value * (1 - dim)) }));
  return (
    <A
      accessibilityRole="button"
      disabled={disabled}
      {...p}
      onPressIn={(e) => {
        down.value = withTiming(1, { duration: 90 });
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        down.value = withSpring(0, { damping: 18, stiffness: 320 });
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic) tick();
        onPress?.(e);
      }}
      style={[style, anim]}
    />
  );
}

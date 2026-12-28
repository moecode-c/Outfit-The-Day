import { View, type ViewProps } from 'react-native';
import Animated, { type AnimatedProps, useReducedMotion } from 'react-native-reanimated';

type Motion = Pick<AnimatedProps<ViewProps>, 'entering' | 'exiting' | 'layout'>;

/**
 * Content that moves or fades in. With "remove animations" on in the phone's settings it is a plain view:
 * an entrance that is skipped can leave the content invisible.
 */
export function Appear({ entering, exiting, layout, ...p }: ViewProps & Motion) {
  return useReducedMotion() ? <View {...p} /> : <Animated.View {...p} entering={entering} exiting={exiting} layout={layout} />;
}

import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/lib/theme';
import { Appear } from './appear';
import { Label } from './text';

type Item = { id: number; m: string };
/** A sheet covers the whole app, so each open sheet brings its own toaster; the newest one speaks. */
const stack: ((m: string) => void)[] = [];
export const toast = (m: string) => stack[stack.length - 1]?.(m);

export function Toaster({ bottom = 74 }: { bottom?: number }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const push = (m: string) => {
      const id = Date.now() + Math.random();
      setItems((s) => (s.some((x) => x.m === m) ? s : [...s.slice(-2), { id, m }])); // several requests can fail for one reason
      const t = setTimeout(() => {
        timers.delete(t);
        setItems((s) => s.filter((x) => x.id !== id));
      }, 3200);
      timers.add(t);
    };
    stack.push(push);
    return () => {
      stack.splice(stack.indexOf(push), 1);
      timers.forEach(clearTimeout);
    };
  }, []);
  return (
    <View pointerEvents="none" style={[s.wrap, { bottom: insets.bottom + bottom }]}>
      {items.map((t) => (
        <Appear key={t.id} entering={FadeInDown.duration(260)} exiting={FadeOut.duration(200)} layout={LinearTransition} style={[s.toast, { backgroundColor: c.ink }]} accessibilityLiveRegion="polite">
          <Label tone="canvas" center>{t.m}</Label>
        </Appear>
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  wrap: { position: 'absolute', left: 20, right: 20, alignItems: 'center', gap: 8, zIndex: 100 },
  toast: { paddingHorizontal: 20, paddingVertical: 13, maxWidth: '100%' },
});

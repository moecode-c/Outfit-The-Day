import { useCallback, useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/lib/theme';
import { hair } from './core';
import { Icon, type IconName } from './icon';
import { TABBAR } from './screen';
import { Tap, tick } from './tap';
import { Label, T } from './text';

export type TabDef = { name: string; icon: IconName; label: string; badge?: number };

/** Five hairline icons, with a short stroke that glides to the open one. */
export function TabBar({ tabs, state, onOpen }: { tabs: TabDef[]; state: { index: number; routes: { key: string; name: string }[] }; onOpen: (routeKey: string) => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const onLayout = useCallback((e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width / tabs.length), [tabs.length]);
  const active = Math.max(0, tabs.findIndex((t) => t.name === state.routes[state.index]?.name));
  return (
    <View onLayout={onLayout} style={[s.bar, { backgroundColor: c.canvas, borderColor: c.line, height: TABBAR + insets.bottom, paddingBottom: insets.bottom }]}>
      {tabs.map((t, i) => {
        const route = state.routes.find((r) => r.name === t.name);
        if (!route) return null;
        const on = i === active;
        return (
          <View key={t.name} style={{ flex: 1 }}>
            {w > 0 && <Stroke on={on} color={c.ink} />}
            <Tap
              scale={0.92}
              testID={`tab-${t.name}`}
              accessibilityRole="tab"
              accessibilityLabel={t.badge ? `${t.label}, ${t.badge}` : t.label}
              accessibilityState={{ selected: on }}
              style={s.tab}
              onPress={() => {
                tick();
                if (!on) onOpen(route.key);
              }}
            >
              <View>
                <Icon name={t.icon} size={22} color={on ? c.ink : c.muted} stroke={on ? 1.7 : 1.2} />
                {!!t.badge && <View style={[s.badge, { backgroundColor: c.ink }]}><T size={9} weight={600} tone="canvas" style={{ lineHeight: 15 }}>{t.badge > 99 ? '99+' : t.badge}</T></View>}
              </View>
              <Label size={9} tone={on ? 'ink' : 'muted'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} center maxFontSizeMultiplier={1.15} style={{ letterSpacing: 0.7, alignSelf: 'stretch', marginHorizontal: 2 }}>{t.label}</Label>
            </Tap>
          </View>
        );
      })}
    </View>
  );
}

function Stroke({ on, color }: { on: boolean; color: string }) {
  const a = useAnimatedStyle(() => ({ transform: [{ scaleX: withSpring(on ? 1 : 0, { damping: 20, stiffness: 240 }) }], opacity: withTiming(on ? 1 : 0, { duration: 160 }) }));
  return <Animated.View style={[s.stroke, { backgroundColor: color }, a]} />;
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: hair },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  stroke: { position: 'absolute', top: 0, alignSelf: 'center', width: 26, height: 1.5 },
  badge: { position: 'absolute', top: -5, right: -9, minWidth: 15, height: 15, borderRadius: 8, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
});

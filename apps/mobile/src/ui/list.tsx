import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { GUTTER, useColors } from '@/lib/theme';
import { hair } from './core';
import { Icon, type IconName } from './icon';
import { Tap } from './tap';
import { Display, Label, T } from './text';

/** A line in a menu. */
export function MenuRow({ icon, label, hint, badge, onPress, right, tone = 'ink', testID }: { icon?: IconName; label: string; hint?: string; badge?: number; onPress?: () => void; right?: React.ReactNode; tone?: 'ink' | 'danger'; testID?: string }) {
  const c = useColors();
  return (
    <Tap scale={1} dim={0.5} onPress={onPress} style={[s.menu, { borderColor: c.line }]} testID={testID}>
      {icon && <Icon name={icon} size={21} color={tone === 'danger' ? c.danger : c.ink} />}
      <View style={{ flex: 1 }}>
        <T size={16} tone={tone}>{label}</T>
        {hint ? <T size={13} tone="muted">{hint}</T> : null}
      </View>
      {!!badge && <View style={[s.count, { backgroundColor: c.ink }]}><T size={11} weight={600} tone="canvas" style={{ lineHeight: 18 }}>{badge}</T></View>}
      {right ?? <Icon name="next" size={14} color={c.muted} />}
    </Tap>
  );
}

/** Tabs that scroll sideways, underlined like the website's. */
export function Tabs<V extends string>({ value, onChange, options }: { value: V; onChange: (v: V) => void; options: { value: V; label: string; count?: number }[] }) {
  const c = useColors();
  return (
    <View style={{ marginHorizontal: -GUTTER, borderBottomWidth: hair, borderColor: c.line, marginBottom: 20 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 24 }}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <Tap key={o.value} haptic scale={1} onPress={() => onChange(o.value)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[s.tab, { borderColor: on ? c.ink : 'transparent' }]}>
              <Label tone={on ? 'ink' : 'muted'}>{o.label}{o.count != null ? <Label tone="subtle">{`  ${o.count}`}</Label> : null}</Label>
            </Tap>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function Section({ title, right, children, style }: { title: React.ReactNode; right?: React.ReactNode; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View style={[{ marginTop: 38 }, style]}>
      <View style={[s.section, { borderColor: c.ink }]}><Label style={{ flex: 1 }}>{title}</Label>{right}</View>
      {children}
    </View>
  );
}

export function Card({ children, onPress, style, testID }: { children: React.ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; testID?: string }) {
  const c = useColors();
  const box = [s.card, { borderColor: c.line }, style];
  return onPress ? <Tap scale={0.99} dim={0.8} onPress={onPress} style={box} testID={testID}>{children}</Tap> : <View style={box} testID={testID}>{children}</View>;
}

/** Name on one side, value on the other. */
export function Fact({ k, children }: { k: string; children: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={[s.fact, { borderColor: c.line }]}>
      <T size={14} tone="muted">{k}</T>
      {typeof children === 'string' || typeof children === 'number' || !children ? <T size={14} end style={{ flex: 1 }} selectable>{children || '—'}</T> : <View style={{ flex: 1, alignItems: 'flex-end' }}>{children}</View>}
    </View>
  );
}

export function Stat({ label, value, hint, onPress }: { label: string; value: React.ReactNode; hint?: string; onPress?: () => void }) {
  const c = useColors();
  const body = (
    <>
      <Label size={9.5} tone="muted">{label}</Label>
      <Display size={25} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{value}</Display>
      {hint ? <T size={12} tone="muted">{hint}</T> : null}
    </>
  );
  const box = [s.stat, { borderColor: c.line, backgroundColor: c.canvas }];
  return onPress ? <Tap onPress={onPress} style={box}>{body}</Tap> : <View style={box}>{body}</View>;
}
export const Stats = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{children}</View>;

/** The phone's own yes/no question. */
export const confirm = (title: string, labels: { yes: string; no: string; text?: string; danger?: boolean }) =>
  new Promise<boolean>((done) =>
    Alert.alert(title, labels.text, [
      { text: labels.no, style: 'cancel', onPress: () => done(false) },
      { text: labels.yes, style: labels.danger === false ? 'default' : 'destructive', onPress: () => done(true) },
    ], { cancelable: true, onDismiss: () => done(false) }),
  );

/** Shows a long list a piece at a time. */
export function useShown<X>(items: X[] | null | undefined, step = 20) {
  const [n, setN] = useState(step);
  return { shown: (items ?? []).slice(0, n), more: (items?.length ?? 0) > n ? () => setN(n + step) : null };
}

const s = StyleSheet.create({
  menu: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 60, borderBottomWidth: hair, paddingVertical: 8 },
  count: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
  tab: { minHeight: 46, justifyContent: 'center', borderBottomWidth: 1.5 },
  section: { flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: 1, paddingBottom: 12, marginBottom: 14 },
  card: { borderWidth: 1, padding: 16, gap: 10 },
  fact: { flexDirection: 'row', gap: 18, paddingVertical: 11, borderBottomWidth: hair },
  stat: { flexGrow: 1, flexBasis: '46%', borderWidth: 1, padding: 16, gap: 8, minHeight: 104 },
});

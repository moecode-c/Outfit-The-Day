import { errorText, money } from '@otd/shared';
import { Image, type ImageProps } from 'expo-image';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useLocale, useTranslations } from '@/lib/i18n';
import { imgUrl } from '@/lib/image';
import { useColors } from '@/lib/theme';
import { Icon, type IconName } from './icon';
import { Tap } from './tap';
import { Display, Label, T, type Tone } from './text';

export const hair = StyleSheet.hairlineWidth;

/* ───────── Buttons ───────── */
type Variant = 'solid' | 'outline' | 'ghost' | 'danger' | 'light';
export type BtnProps = { children: React.ReactNode; onPress?: () => void; variant?: Variant; size?: 'sm' | 'md' | 'lg'; loading?: boolean; disabled?: boolean; icon?: IconName; full?: boolean; style?: StyleProp<ViewStyle>; testID?: string; accessibilityLabel?: string };
export function Button({ children, onPress, variant = 'solid', size = 'md', loading, disabled, icon, full, style, testID, accessibilityLabel }: BtnProps) {
  const c = useColors();
  const tone: Tone = variant === 'solid' ? 'canvas' : variant === 'danger' ? 'danger' : 'ink';
  const fg = variant === 'solid' ? c.canvas : variant === 'danger' ? c.danger : variant === 'light' ? '#0a0a0a' : c.ink;
  const off = disabled || loading;
  return (
    <Tap
      haptic={size !== 'sm'}
      onPress={onPress}
      disabled={off}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      hitSlop={size === 'sm' ? 6 : undefined}
      style={[
        s.btn,
        size === 'sm' ? s.sm : size === 'lg' ? s.lg : s.md,
        variant === 'solid' && { backgroundColor: c.ink },
        variant === 'light' && { backgroundColor: '#ffffff' },
        variant === 'outline' && { borderWidth: 1, borderColor: c.ink },
        variant === 'danger' && { borderWidth: 1, borderColor: c.danger },
        variant === 'ghost' && { paddingHorizontal: 8 },
        full && { alignSelf: 'stretch' },
        disabled && !loading ? { opacity: 0.35 } : null,
        style,
      ]}
    >
      {/* The label keeps its place while loading, so the button does not change size. */}
      <View style={[s.btnIn, loading ? { opacity: 0 } : null]}>
        {icon && <Icon name={icon} size={16} color={fg} />}
        <Label tone={tone} center numberOfLines={2} underline={variant === 'ghost'} style={[{ flexShrink: 1 }, variant === 'light' && { color: '#0a0a0a' }]}>{children}</Label>
      </View>
      {loading && <ActivityIndicator size="small" color={fg} style={StyleSheet.absoluteFill} />}
    </Tap>
  );
}

/** An underlined word that does something. */
export function TextLink({ children, onPress, tone = 'ink', testID }: { children: React.ReactNode; onPress?: () => void; tone?: Tone; testID?: string }) {
  const c = useColors();
  return (
    <Tap onPress={onPress} hitSlop={12} dim={0.5} testID={testID}>
      <View style={{ alignSelf: 'flex-start', borderBottomWidth: 1, borderColor: tone === 'ink' ? c.ink : tone === 'danger' ? c.danger : c.line, paddingBottom: 2 }}><Label tone={tone}>{children}</Label></View>
    </Tap>
  );
}

export function IconButton({ name, onPress, label, size = 22, color, fill, badge, style, testID }: { name: IconName; onPress?: () => void; label: string; size?: number; color?: string; fill?: boolean; badge?: number; style?: StyleProp<ViewStyle>; testID?: string }) {
  const c = useColors();
  return (
    <Tap onPress={onPress} accessibilityLabel={label} style={[s.iconBtn, style]} scale={0.9} testID={testID}>
      <Icon name={name} size={size} color={color} fill={fill} />
      {!!badge && (
        <View style={[s.badge, { backgroundColor: color ?? c.ink }]}>
          <T size={9} weight={600} style={{ color: color ? '#0a0a0a' : c.canvas, lineHeight: 15 }}>{badge > 99 ? '99+' : badge}</T>
        </View>
      )}
    </Tap>
  );
}

/* ───────── Display ───────── */
export function Badge({ children, tone = 'default' }: { children: React.ReactNode; tone?: 'default' | 'solid' | 'muted' | 'danger' }) {
  const c = useColors();
  return (
    <View
      style={[
        s.tag,
        tone === 'default' && { borderColor: c.ink },
        tone === 'solid' && { backgroundColor: c.ink, borderColor: c.ink },
        tone === 'muted' && { backgroundColor: c.wash, borderColor: c.wash },
        tone === 'danger' && { borderColor: c.danger },
      ]}
    >
      <Label size={9.5} tone={tone === 'solid' ? 'canvas' : tone === 'muted' ? 'muted' : tone === 'danger' ? 'danger' : 'ink'} style={{ letterSpacing: 1 }}>{children}</Label>
    </View>
  );
}

export function Price({ price, original, size = 14, center }: { price: number; original?: number; size?: number; center?: boolean }) {
  const locale = useLocale();
  const sale = !!original && original > price;
  return (
    <View style={[s.price, center && { justifyContent: 'center' }]}>
      <T size={size} weight={sale ? 600 : 400}>{money(price, locale)}</T>
      {sale && <T size={size - 1} tone="muted" strike>{money(original, locale)}</T>}
    </View>
  );
}

export function Stars({ value, size = 13, onChange }: { value: number; size?: number; onChange?: (v: number) => void }) {
  const row = [1, 2, 3, 4, 5];
  if (!onChange)
    return (
      <View style={s.stars} accessible accessibilityLabel={`${value} / 5`}>
        {row.map((i) => <Icon key={i} name="star" size={size} fill={i <= Math.round(value)} />)}
      </View>
    );
  return (
    <View style={[s.stars, { gap: 6 }]}>
      {row.map((i) => (
        <Tap key={i} haptic onPress={() => onChange(i)} hitSlop={6} accessibilityLabel={`${i} / 5`} accessibilityState={{ selected: i === value }}>
          <Icon name="star" size={size} fill={i <= value} />
        </Tap>
      ))}
    </View>
  );
}

export function Notice({ children, tone = 'default' }: { children: React.ReactNode; tone?: 'default' | 'danger' }) {
  const c = useColors();
  return (
    <View style={[s.notice, tone === 'danger' ? { borderColor: c.danger } : { borderColor: c.ink, backgroundColor: c.wash }]}>
      {typeof children === 'string' ? <T size={14} tone={tone === 'danger' ? 'danger' : 'ink'}>{children}</T> : children}
    </View>
  );
}

export function ErrorText({ error }: { error: any }) {
  const locale = useLocale();
  if (!error) return null;
  return <T size={13.5} tone="danger" accessibilityRole="alert">{errorText(error, locale)}</T>;
}

/** A calm, centred empty state. */
export function Empty({ children, icon, action }: { children: React.ReactNode; icon?: IconName; action?: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={s.empty}>
      {icon && <Icon name={icon} size={34} color={c.subtle} stroke={0.9} />}
      <T tone="muted" center>{children}</T>
      {action && <View>{action}</View>}
    </View>
  );
}

/** A screen that could not load, with a way to try again. */
export function Failed({ error, onRetry }: { error: any; onRetry: () => void }) {
  const locale = useLocale();
  const t = useTranslations('errorPage');
  const c = useColors();
  const gone = error?.status === 404;
  return (
    <View style={s.empty}>
      <Icon name={error?.status ? 'close' : 'offline'} size={34} color={c.subtle} stroke={0.9} />
      <Display size={26} center>{gone ? t('notFoundTitle') : t('title')}</Display>
      <T tone="muted" center>{gone ? t('notFoundText') : errorText(error, locale)}</T>
      {!gone && <Button variant="outline" onPress={onRetry} style={{ alignSelf: 'center' }}>{t('retry')}</Button>}
    </View>
  );
}

export const Line = ({ strong, style }: { strong?: boolean; style?: StyleProp<ViewStyle> }) => {
  const c = useColors();
  return <View style={[{ height: strong ? 1 : hair, backgroundColor: strong ? c.ink : c.line }, style]} />;
};

/* ───────── Images ───────── */
/** `w` is how wide the image is shown, in points: only as many pixels as that needs are downloaded. */
export function Img({ src, w, ratio, style, contentFit = 'cover', ...p }: Omit<ImageProps, 'source'> & { src?: string | null; w: number; ratio?: number }) {
  const c = useColors();
  const uri = imgUrl(src, w);
  return <Image source={uri ? { uri } : undefined} contentFit={contentFit} transition={280} recyclingKey={uri} style={[{ backgroundColor: c.wash, width: w }, ratio ? { aspectRatio: ratio } : null, style]} {...p} />;
}

/* ───────── Placeholders ───────── */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const o = useSharedValue(1);
  useEffect(() => {
    o.value = withRepeat(withTiming(0.45, { duration: 800 }), -1, true);
  }, [o]);
  const a = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[{ backgroundColor: c.dark ? '#1c1c1c' : '#efefef' }, style, a]} />;
}
/** Grey lines standing in for a list while it loads. */
export function ListSkeleton({ rows = 6, image }: { rows?: number; image?: boolean }) {
  return (
    <View accessibilityLabel="Loading" style={{ gap: 26, paddingTop: 8 }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 16 }}>
          {image && <Skeleton style={{ width: 64, height: 84 }} />}
          <View style={{ flex: 1, gap: 10, justifyContent: 'center' }}>
            <Skeleton style={{ height: 13, width: '45%' }} />
            <Skeleton style={{ height: 11, width: '80%' }} />
            <Skeleton style={{ height: 11, width: '30%' }} />
          </View>
        </View>
      ))}
    </View>
  );
}
export const Spinner = () => {
  const c = useColors();
  return <ActivityIndicator color={c.ink} />;
};

const s = StyleSheet.create({
  btn: { alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
  btnIn: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sm: { paddingHorizontal: 14, minHeight: 38, paddingVertical: 8 },
  md: { paddingHorizontal: 24, minHeight: 50, paddingVertical: 12 },
  lg: { paddingHorizontal: 28, minHeight: 56, paddingVertical: 14 },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 5, right: 3, minWidth: 15, height: 15, borderRadius: 8, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  tag: { borderWidth: 1, paddingHorizontal: 7, paddingVertical: 3, alignSelf: 'flex-start' },
  price: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  stars: { flexDirection: 'row', gap: 2, direction: 'ltr' },
  notice: { borderWidth: 1, paddingHorizontal: 16, paddingVertical: 13 },
  empty: { alignItems: 'center', justifyContent: 'center', gap: 18, paddingVertical: 72, paddingHorizontal: 24 },
});

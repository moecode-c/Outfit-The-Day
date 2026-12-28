import { Children, isValidElement } from 'react';
import { StyleSheet, Text, type TextProps, type TextStyle } from 'react-native';
import { isArabic, sans, serif, type Weight } from '@/lib/fonts';
import { useLocale } from '@/lib/i18n';
import { type Colors, useColors } from '@/lib/theme';

export type Tone = 'ink' | 'muted' | 'subtle' | 'canvas' | 'danger' | 'white';
const color = (c: Colors, t: Tone) => (t === 'white' ? '#ffffff' : c[t]);

function plain(node: React.ReactNode): string {
  let s = '';
  Children.forEach(node, (n) => {
    if (typeof n === 'string' || typeof n === 'number') s += n;
    else if (isValidElement<{ children?: React.ReactNode }>(n)) s += plain(n.props.children);
  });
  return s;
}
/** The typeface follows the script of the words, so a Latin brand name stays Latin on an Arabic screen. */
// A lone Arabic letter in an English label ("Brand name · ع") does not make the label Arabic.
const script = (s: string, locale: string) => (isArabic(s) && !(/[A-Za-z]{2}/.test(s) && !/[\u0600-\u06FF]{2}/.test(s)) ? true : /[A-Za-z]/.test(s) ? false : locale === 'ar');

export type TProps = TextProps & { tone?: Tone; size?: number; weight?: Weight; center?: boolean; end?: boolean; strike?: boolean; underline?: boolean };
const align = (p: { center?: boolean; end?: boolean }): TextStyle['textAlign'] => (p.center ? 'center' : p.end ? 'right' : 'left'); // left and right swap by themselves in Arabic
const deco = (p: { strike?: boolean; underline?: boolean }) => (p.strike ? 'line-through' : p.underline ? 'underline' : undefined);

/** Running text. */
export function T({ tone = 'ink', size = 15, weight = 400, center, end, strike, underline, style, children, ...p }: TProps) {
  const c = useColors();
  const ar = script(plain(children), useLocale());
  return (
    <Text
      maxFontSizeMultiplier={1.35}
      {...p}
      style={[{ color: color(c, tone), fontSize: size, lineHeight: Math.round(size * (ar ? 1.65 : 1.5)), fontFamily: sans(ar, weight), textAlign: align({ center, end }), textDecorationLine: deco({ strike, underline }) }, style]}
    >
      {children}
    </Text>
  );
}

/** Small capitals with wide tracking: the site's voice for buttons, captions and navigation. */
export function Label({ tone = 'ink', size = 11, weight = 500, center, end, strike, underline, style, children, ...p }: TProps) {
  const c = useColors();
  const ar = script(plain(children), useLocale());
  return (
    <Text
      maxFontSizeMultiplier={1.25}
      {...p}
      style={[
        s.label,
        { color: color(c, tone), fontSize: ar ? size + 1.5 : size, lineHeight: Math.round((ar ? size + 1.5 : size) * 1.55), fontFamily: sans(ar, weight), textAlign: align({ center, end }), textDecorationLine: deco({ strike, underline }) },
        ar ? s.noTracking : null, // tracking breaks the joins between Arabic letters
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/** Playfair headlines. */
export function Display({ tone = 'ink', size = 30, center, end, italic, style, children, ...p }: TProps & { italic?: boolean }) {
  const c = useColors();
  const ar = script(plain(children), useLocale());
  const px = ar ? size * 0.92 : size;
  return (
    <Text
      maxFontSizeMultiplier={1.15}
      {...p}
      style={[{ color: color(c, tone), fontSize: px, lineHeight: Math.round(px * (ar ? 1.6 : 1.18)), letterSpacing: ar ? 0 : -0.01 * size, fontFamily: serif(ar, italic), textAlign: align({ center, end }) }, style]}
    >
      {children}
    </Text>
  );
}

const s = StyleSheet.create({ label: { textTransform: 'uppercase', letterSpacing: 1.75 }, noTracking: { letterSpacing: 0, textTransform: 'none' } });

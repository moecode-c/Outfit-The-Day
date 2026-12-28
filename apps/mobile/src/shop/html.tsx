import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { open } from '@/lib/links';
import { useColors } from '@/lib/theme';
import { Display, T } from '@/ui';

/** The information pages are small pieces of HTML written by the OTD team. This shows them with the app's own type. */
export type Span = { text: string; bold?: boolean; italic?: boolean; href?: string };
export type HtmlBlock = { kind: 'p' | 'h' | 'li'; n?: number; spans: Span[] };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', copy: '©' };
const code = (n: number, raw: string) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : raw);
const decode = (s: string) => s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, e: string) => (e[0] === '#' ? code(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : Number(e.slice(1)), m) : (ENTITIES[e.toLowerCase()] ?? m)));

export function parseHtml(html: string): HtmlBlock[] {
  const blocks: HtmlBlock[] = [];
  let cur: HtmlBlock = { kind: 'p', spans: [] };
  let bold = 0;
  let italic = 0;
  let href: string | undefined;
  let count: number | null = null;
  const flush = (next: HtmlBlock['kind'], n?: number) => {
    if (cur.spans.some((x) => x.text.trim())) {
      cur.spans[0].text = cur.spans[0].text.trimStart();
      cur.spans[cur.spans.length - 1].text = cur.spans[cur.spans.length - 1].text.trimEnd();
      blocks.push(cur);
    }
    cur = { kind: next, n, spans: [] };
  };
  // Comments, scripts and styles match first and are skipped whole.
  for (const m of html.matchAll(/<!--[^]*?-->|<(script|style)\b[^]*?<\/\1\s*>|<(\/?)([a-z][a-z0-9]*)\b([^>]*)>|([^<]+|<)/gi)) {
    if (!m[3] && m[5] === undefined) continue;
    if (m[5] !== undefined) {
      const text = decode(m[5].replace(/[ \t\r\n]+/g, ' '));
      const last = cur.spans[cur.spans.length - 1];
      if (!text || (text === ' ' && (!last || /\s$/.test(last.text)))) continue;
      cur.spans.push({ text, bold: bold > 0, italic: italic > 0, href });
      continue;
    }
    const end = m[2] === '/';
    const tag = m[3].toLowerCase();
    if (tag === 'b' || tag === 'strong') bold = Math.max(0, bold + (end ? -1 : 1));
    else if (tag === 'i' || tag === 'em') italic = Math.max(0, italic + (end ? -1 : 1));
    else if (tag === 'a') href = end ? undefined : decode(/href\s*=\s*["']?([^"'\s>]+)/i.exec(m[4])?.[1] ?? '') || undefined;
    else if (tag === 'br') cur.spans.push({ text: '\n' });
    else if (tag === 'ol') { flush('p'); count = end ? null : 0; }
    else if (tag === 'ul') { flush('p'); count = null; }
    else if (tag === 'li') flush(end ? 'p' : 'li', !end && count !== null ? ++count : undefined);
    else if (/^h[1-6]$/.test(tag)) flush(end ? 'p' : 'h');
    else if (/^(p|div|section|article|blockquote|tr|table)$/.test(tag)) flush('p');
  }
  flush('p');
  return blocks;
}

export function Html({ html }: { html: string }) {
  const c = useColors();
  const blocks = useMemo(() => parseHtml(html), [html]);
  const spans = (b: HtmlBlock) => b.spans.map((x, i) => (
    <T key={i} size={15.5} tone={x.href ? 'ink' : 'muted'} weight={x.bold ? 600 : 400} underline={!!x.href} onPress={x.href ? () => open(x.href) : undefined} style={[x.bold && { color: c.ink }, x.italic && { fontStyle: 'italic' }]}>{x.text}</T>
  ));
  return (
    <View style={{ gap: 16 }}>
      {blocks.map((b, i) =>
        b.kind === 'h' ? <Display key={i} size={23} style={{ marginTop: 14 }}>{b.spans.map((x) => x.text).join('')}</Display>
        : b.kind === 'li' ? (
          <View key={i} style={s.li}>
            {b.n ? <T size={15.5} tone="muted">{b.n}.</T> : <View style={[s.dash, { backgroundColor: c.muted }]} />}
            <T size={15.5} tone="muted" style={{ flex: 1 }}>{spans(b)}</T>
          </View>
        ) : <T key={i} size={15.5} tone="muted">{spans(b)}</T>,
      )}
    </View>
  );
}
const s = StyleSheet.create({ li: { flexDirection: 'row', gap: 12 }, dash: { width: 10, height: 1, marginTop: 12 } });

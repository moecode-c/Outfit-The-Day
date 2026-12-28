import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { date as fmtDate, digits } from '@otd/shared';
import { useEffect, useRef, useState } from 'react';
import { FlatList, Platform, StyleSheet, TextInput, type TextInputProps, View } from 'react-native';
import Animated, { FadeIn, LinearTransition, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { type Picked, pickDocument, pickPhotos, takePhoto, upload } from '@/lib/files';
import { isArabic, sans } from '@/lib/fonts';
import { countUpload, useLatest } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import { GUTTER, useColors } from '@/lib/theme';
import { Appear } from './appear';
import { Button, ErrorText, hair, Img, Spinner } from './core';
import { Icon, type IconName } from './icon';
import { Sheet } from './sheet';
import { Tap } from './tap';
import { Label, T } from './text';

/* ───────── Text fields ───────── */
export function Field({ label, hint, error, children }: { label?: React.ReactNode; hint?: React.ReactNode; error?: string | null; children: React.ReactNode }) {
  return (
    <View>
      {label ? <Label tone="muted" style={{ marginBottom: 2 }}>{label}</Label> : null}
      {children}
      {error ? <T size={12.5} tone="danger" style={{ marginTop: 6 }}>{error}</T> : hint ? <T size={12.5} tone="muted" style={{ marginTop: 6 }}>{hint}</T> : null}
    </View>
  );
}

type InputProps = TextInputProps & {
  label?: string;
  hint?: React.ReactNode;
  error?: string | null;
  /** Reads the field in one direction whatever the language: emails, codes, English or Arabic text. */
  dir?: 'ltr' | 'rtl';
  /** Whole or decimal numbers; Arabic digits are turned into 0-9 as they are typed. */
  number?: boolean | 'decimal' | 'signed';
  right?: React.ReactNode;
  box?: boolean;
};

export function toNumberText(s: string, kind: true | 'decimal' | 'signed') {
  let out = '';
  for (const ch of s) {
    const d = digits(ch);
    if (d) out += d;
    else if (kind !== true && /[.,٫]/.test(ch) && !out.includes('.')) out += '.';
    else if (kind === 'signed' && /[-−]/.test(ch) && !out) out = '-';
  }
  return out;
}

export function Input({ label, hint, error, dir, number, right, box, multiline, value, onChangeText, style, editable = true, ...p }: InputProps) {
  const c = useColors();
  const locale = useLocale();
  const focus = useSharedValue(0);
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: focus.value }] }));
  const ar = value ? isArabic(value) : (dir ?? (locale === 'ar' ? 'rtl' : 'ltr')) === 'rtl';
  const rtl = locale === 'ar';
  // Under its label in Arabic, whatever is typed. iPhones swap left and right in Arabic; Android's text fields do not.
  const toRight = Platform.OS === 'ios' ? !rtl && dir === 'rtl' : rtl || dir === 'rtl';
  const framed = multiline || box;
  return (
    <Field label={label} hint={hint} error={error}>
      <View style={[framed ? { borderWidth: 1, borderColor: c.line, marginTop: 6 } : { borderBottomWidth: 1, borderColor: c.line }, s.inputRow, !editable && { opacity: 0.5 }]}>
        <TextInput
          maxFontSizeMultiplier={1.3}
          accessibilityLabel={label}
          value={value}
          editable={editable}
          multiline={multiline}
          placeholderTextColor={c.subtle}
          selectionColor={c.ink}
          cursorColor={c.ink}
          keyboardAppearance={c.dark ? 'dark' : 'light'}
          textAlignVertical={multiline ? 'top' : 'center'}
          keyboardType={number ? (number === 'signed' ? 'numbers-and-punctuation' : number === 'decimal' ? 'decimal-pad' : 'number-pad') : undefined}
          {...p}
          onChangeText={(v) => onChangeText?.(number ? toNumberText(v, number) : v)}
          onFocus={(e) => {
            focus.value = withTiming(1, { duration: 280 });
            p.onFocus?.(e);
          }}
          onBlur={(e) => {
            focus.value = withTiming(0, { duration: 200 });
            p.onBlur?.(e);
          }}
          style={[
            s.input,
            { color: c.ink, fontFamily: sans(ar), textAlign: toRight ? 'right' : 'left', writingDirection: dir ?? (rtl ? 'rtl' : 'ltr') },
            framed && { paddingHorizontal: 14 },
            multiline && { minHeight: 110, paddingTop: 12, paddingBottom: 12 },
            style,
          ]}
        />
        {right}
        {!framed && <Animated.View style={[s.focus, { backgroundColor: c.ink }, line]} pointerEvents="none" />}
      </View>
    </Field>
  );
}

export function PasswordInput(p: InputProps) {
  const [show, setShow] = useState(false);
  const t = useTranslations('auth');
  return (
    <Input
      dir="ltr"
      autoCapitalize="none"
      autoCorrect={false}
      {...p}
      secureTextEntry={!show}
      right={
        <Tap onPress={() => setShow(!show)} hitSlop={12} style={{ paddingStart: 12 }}>
          <Label tone="muted">{show ? t('hidePassword') : t('showPassword')}</Label>
        </Tap>
      }
    />
  );
}

/** A search box that searches when the person presses the key, or clears it. */
export function SearchInput({ value, onSearch, placeholder, number }: { value: string; onSearch: (q: string) => void; placeholder: string; number?: boolean }) {
  const [q, setQ] = useState(value);
  const c = useColors();
  const t = useTranslations('shop');
  return (
    <Input
      value={q}
      onChangeText={(v) => {
        setQ(v);
        if (!v && value) onSearch('');
      }}
      placeholder={placeholder}
      returnKeyType="search"
      autoCorrect={false}
      autoCapitalize="none"
      onSubmitEditing={() => onSearch(q.trim())}
      keyboardType={number ? 'numbers-and-punctuation' : undefined}
      right={
        q ? (
          <Tap onPress={() => { setQ(''); onSearch(''); }} hitSlop={12} accessibilityLabel={t('clear')}><Icon name="close" size={16} color={c.muted} /></Tap>
        ) : (
          <Icon name="search" size={18} color={c.muted} />
        )
      }
    />
  );
}

/** Paired English and Arabic text. */
export function I18nInput({ label, value, onChange, textarea, required }: { label: string; value: { en?: string; ar?: string } | undefined; onChange: (v: { en: string; ar: string }) => void; textarea?: boolean; required?: boolean }) {
  const v = { en: value?.en ?? '', ar: value?.ar ?? '' };
  return (
    <View style={{ gap: 18 }}>
      <Input label={`${label} · EN${required ? ' *' : ''}`} dir="ltr" value={v.en} onChangeText={(en) => onChange({ ...v, en })} multiline={textarea} />
      <Input label={`${label} · ع`} dir="rtl" value={v.ar} onChangeText={(ar) => onChange({ ...v, ar })} multiline={textarea} />
    </View>
  );
}

/* ───────── Choices ───────── */
export function Check({ label, checked, onChange, disabled }: { label: React.ReactNode; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const c = useColors();
  return (
    <Tap haptic scale={0.99} disabled={disabled} onPress={() => onChange(!checked)} style={s.check} accessibilityRole="checkbox" accessibilityState={{ checked, disabled }}>
      <View style={[s.boxSm, { borderColor: c.ink }, checked && { backgroundColor: c.ink }]}>{checked && <Icon name="check" size={13} color={c.canvas} stroke={2} />}</View>
      {typeof label === 'string' ? <T size={14.5} style={{ flex: 1 }}>{label}</T> : label}
    </Tap>
  );
}

export function Radio({ label, desc, checked, onChange, right, children }: { label: React.ReactNode; desc?: React.ReactNode; checked: boolean; onChange: () => void; right?: React.ReactNode; children?: React.ReactNode }) {
  const c = useColors();
  return (
    <Tap haptic scale={0.99} dim={0.85} onPress={onChange} style={[s.radio, { borderColor: checked ? c.ink : c.line }]} accessibilityRole="radio" accessibilityState={{ checked }}>
      <View style={[s.dot, { borderColor: c.ink }]}>{checked && <Appear entering={FadeIn.duration(160)} style={[s.dotIn, { backgroundColor: c.ink }]} />}</View>
      <View style={{ flex: 1, gap: 3 }}>
        {typeof label === 'string' ? <T size={15} weight={500}>{label}</T> : label}
        {typeof desc === 'string' ? <T size={13.5} tone="muted">{desc}</T> : desc}
        {children}
      </View>
      {right}
    </Tap>
  );
}

export type Option<V extends string = string> = { value: V; label: string; hint?: string };

/** The website's drop-down: a field that opens a sheet of choices, with a search box when the list is long. */
export function Select<V extends string>({ label, value, onChange, options, placeholder, hint, error, disabled, testID }: { label?: string; value: V | ''; onChange: (v: V) => void; options: Option<V>[]; placeholder?: string; hint?: string; error?: string | null; disabled?: boolean; testID?: string }) {
  const c = useColors();
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.value === value);
  return (
    <>
      <Field label={label} hint={hint} error={error}>
        <Tap testID={testID} scale={1} disabled={disabled} onPress={() => setOpen(true)} style={[s.select, { borderColor: c.line }, disabled && { opacity: 0.5 }]} accessibilityLabel={[label, cur?.label].filter(Boolean).join(', ')}>
          <T size={15.5} tone={cur ? 'ink' : 'subtle'} numberOfLines={1} style={{ flex: 1 }}>{cur?.label ?? placeholder ?? '—'}</T>
          <Icon name="down" size={15} color={c.muted} />
        </Tap>
      </Field>
      <OptionSheet open={open} onClose={() => setOpen(false)} title={label ?? placeholder ?? ''} options={options} value={value} onChange={(v) => { onChange(v); setOpen(false); }} />
    </>
  );
}

export function OptionSheet<V extends string>({ open, onClose, title, options, value, onChange }: { open: boolean; onClose: () => void; title: string; options: Option<V>[]; value?: V | ''; onChange: (v: V) => void }) {
  const c = useColors();
  const t = useTranslations('common');
  const [q, setQ] = useState('');
  useEffect(() => {
    if (open) setQ('');
  }, [open]);
  const long = options.length > 12;
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q.trim().toLowerCase())) : options;
  return (
    <Sheet open={open} onClose={onClose} title={title} bare tall={long}>
      {long && (
        <View style={{ paddingHorizontal: GUTTER, paddingBottom: 8 }}>
          <Input value={q} onChangeText={setQ} placeholder={t('search')} autoCorrect={false} right={<Icon name="search" size={18} color={c.muted} />} />
        </View>
      )}
      <FlatList
        data={shown}
        keyExtractor={(o) => o.value}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 40 }}
        renderItem={({ item: o }) => (
          <Tap haptic scale={1} onPress={() => onChange(o.value)} style={[s.option, { borderColor: c.line }]} accessibilityState={{ selected: o.value === value }}>
            <View style={{ flex: 1 }}>
              <T size={16} weight={o.value === value ? 600 : 400}>{o.label}</T>
              {o.hint && <T size={13} tone="muted">{o.hint}</T>}
            </View>
            {o.value === value && <Icon name="check" size={18} />}
          </Tap>
        )}
      />
    </Sheet>
  );
}

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isoLocal = (d: Date) => `${isoDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const parseLocal = (v: string) => {
  const m = /^(\d+)-(\d+)-(\d+)(?:T(\d+):(\d+))?/.exec(v);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)) : new Date();
};

/** A date ("2026-05-01"), or with `time` a local date and time ("2026-05-01T18:30"), as in the website's inputs. */
export function DateInput({ label, value, onChange, time, clearable }: { label: string; value: string; onChange: (v: string) => void; time?: boolean; clearable?: boolean }) {
  const c = useColors();
  const locale = useLocale();
  const t = useTranslations('common');
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Date>(new Date());
  const emit = (d: Date) => onChange(time ? isoLocal(d) : isoDay(d));
  const start = () => {
    const d = value ? parseLocal(value) : new Date();
    if (Platform.OS !== 'android') {
      setDraft(d);
      return setOpen(true);
    }
    DateTimePickerAndroid.open({
      value: d,
      mode: 'date',
      onChange: (e, day) => {
        if (e.type !== 'set' || !day) return;
        if (!time) return emit(day);
        DateTimePickerAndroid.open({ value: day, mode: 'time', is24Hour: false, onChange: (e2, at) => e2.type === 'set' && at && emit(at) });
      },
    });
  };
  return (
    <>
      <Field label={label}>
        <Tap scale={1} onPress={start} style={[s.select, { borderColor: c.line }]} accessibilityLabel={label}>
          <T size={15.5} tone={value ? 'ink' : 'subtle'} style={{ flex: 1 }} numberOfLines={1}>{value ? fmtDate(parseLocal(value), locale, time) : '—'}</T>
          {clearable && value ? (
            <Tap onPress={() => onChange('')} hitSlop={12} accessibilityLabel={t('remove')}><Icon name="close" size={15} color={c.muted} /></Tap>
          ) : (
            <Icon name="calendar" size={17} color={c.muted} />
          )}
        </Tap>
      </Field>
      {Platform.OS === 'ios' && (
        <Sheet open={open} onClose={() => setOpen(false)} title={label} footer={<Button full onPress={() => { emit(draft); setOpen(false); }}>{t('done')}</Button>}>
          <DateTimePicker value={draft} mode={time ? 'datetime' : 'date'} display="inline" themeVariant={c.dark ? 'dark' : 'light'} accentColor={c.ink} onChange={(_, d) => d && setDraft(d)} />
        </Sheet>
      )}
    </>
  );
}

/* ───────── Files ───────── */
type Source = 'photos' | 'camera' | 'document';

function SourceSheet({ open, onClose, sources, onPick }: { open: boolean; onClose: () => void; sources: Source[]; onPick: (s: Source) => void }) {
  const c = useColors();
  const t = useTranslations('app');
  const icons: Record<Source, IconName> = { photos: 'image', camera: 'camera', document: 'file' };
  return (
    <Sheet open={open} onClose={onClose} title={t('addFile')}>
      {sources.map((x) => (
        <Tap key={x} onPress={() => onPick(x)} style={[s.source, { borderColor: c.line }]} testID={`source-${x}`}>
          <Icon name={icons[x]} />
          <T size={16}>{t(x)}</T>
        </Tap>
      ))}
    </Sheet>
  );
}

function usePicker(sources: Source[], limit: number, onFiles: (f: Picked[]) => Promise<void>) {
  const t = useTranslations('app');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<any>(null);
  const pick = async (src: Source) => {
    setOpen(false);
    setError(null);
    await new Promise((r) => setTimeout(r, 320)); // iOS cannot open the picker while the sheet is still leaving
    let counted = false;
    try {
      const files = src === 'camera' ? await takePhoto() : src === 'photos' ? await pickPhotos(limit) : await pickDocument();
      if (files === null) throw new Error(t('noCamera'));
      if (!files.length) return;
      counted = true;
      countUpload(1);
      setBusy(true);
      await onFiles(files.slice(0, limit));
    } catch (e) {
      setError(e);
    } finally {
      if (counted) countUpload(-1);
      setBusy(false);
    }
  };
  const sheet = <SourceSheet open={open} onClose={() => setOpen(false)} sources={sources} onPick={(x) => void pick(x)} />;
  return { open: () => setOpen(true), busy, error, sheet };
}

export function ImagesInput({ value, onChange, max = 12, visibility = 'public' }: { value: string[]; onChange: (v: string[]) => void; max?: number; visibility?: 'public' | 'private' }) {
  const c = useColors();
  const t = useTranslations('common');
  const ta = useTranslations('app');
  const latest = useRef({ value, onChange });
  useEffect(() => {
    latest.current = { value, onChange };
  });
  const left = max - value.length;
  const p = usePicker(['photos', 'camera'], left, async (files) => {
    for (const f of files) {
      const { url } = await upload(f, visibility);
      const now = latest.current;
      const next = [...now.value, url];
      latest.current = { ...now, value: next }; // the next photo may arrive before the form has drawn this one
      now.onChange(next);
    }
  });
  const [picked, setPicked] = useState<number | null>(null);
  const move = (to: number) => {
    if (picked === null) return;
    const n = [...value];
    const [x] = n.splice(picked, 1);
    n.splice(to, 0, x);
    onChange(n);
    setPicked(to);
  };
  return (
    <View style={{ gap: 10, marginTop: 8 }}>
      <View style={s.photos}>
        {value.map((src, i) => (
          <Appear key={src + i} layout={LinearTransition}>
            <Tap onPress={() => setPicked(picked === i ? null : i)} accessibilityLabel={`${i + 1}`}>
              {visibility === 'private' ? <View style={[s.photo, s.center, { backgroundColor: c.wash }]}><Icon name="check" /></View> : <Img src={src} w={84} style={s.photo} />}
              {picked === i && <View style={[StyleSheet.absoluteFill, { borderWidth: 2, borderColor: c.ink }]} />}
              {i === 0 && max > 1 && visibility === 'public' && <View style={[s.first, { backgroundColor: c.ink }]}><T size={9} tone="canvas" weight={600} style={{ lineHeight: 14 }}>1</T></View>}
            </Tap>
          </Appear>
        ))}
        {left > 0 && (
          <Tap disabled={p.busy} onPress={p.open} accessibilityLabel={t('upload')} style={[s.photo, s.center, { borderWidth: 1, borderStyle: 'dashed', borderColor: c.subtle }]} testID="add-photo">
            {p.busy ? <Spinner /> : <Icon name="plus" color={c.muted} />}
          </Tap>
        )}
      </View>
      {picked !== null && picked < value.length && (
        <View style={s.photoBar}>
          {max > 1 && <Button size="sm" variant="outline" disabled={picked === 0} onPress={() => move(picked - 1)} accessibilityLabel={t('prev')}>←</Button>}
          {max > 1 && <Button size="sm" variant="outline" disabled={picked === value.length - 1} onPress={() => move(picked + 1)} accessibilityLabel={t('next')}>→</Button>}
          <Button size="sm" variant="danger" onPress={() => { onChange(value.filter((_, k) => k !== picked)); setPicked(null); }}>{t('remove')}</Button>
        </View>
      )}
      {value.length > 1 && picked === null && <T size={12.5} tone="muted">{ta('photoHint')}</T>}
      {p.busy && <T size={12.5} tone="muted">{t('uploading')}</T>}
      <ErrorText error={p.error} />
      {p.sheet}
    </View>
  );
}

export function FileInput({ value, onChange, visibility = 'private', images, label }: { value?: string; onChange: (url: string) => void; visibility?: 'public' | 'private'; images?: boolean; label?: string }) {
  const c = useColors();
  const t = useTranslations('common');
  const [name, setName] = useState('');
  const latest = useLatest(onChange);
  const p = usePicker(images ? ['photos', 'camera'] : ['photos', 'camera', 'document'], 1, async ([f]) => {
    const { url } = await upload(f, visibility);
    latest.current(url);
    setName(f.name);
  });
  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      <Tap onPress={p.open} disabled={p.busy} style={[s.file, { borderColor: value ? c.ink : c.subtle, borderStyle: value ? 'solid' : 'dashed' }]} testID="file-input">
        {p.busy ? <Spinner /> : <Icon name={value ? 'check' : 'upload'} size={20} />}
        <View style={{ flex: 1 }}>
          <T size={14.5}>{p.busy ? t('uploading') : value ? name || t('done') : (label ?? t('upload'))}</T>
        </View>
        {value && !p.busy && <Label tone="muted">{t('edit')}</Label>}
      </Tap>
      <ErrorText error={p.error} />
      {p.sheet}
    </View>
  );
}

/** Asks for the reason behind a rejection or a cancellation. */
export function ReasonSheet({ open, title, onClose, onSubmit, busy, error, cta }: { open: boolean; title: string; onClose: () => void; onSubmit: (reason: string) => void; busy?: boolean; error?: any; cta?: string }) {
  const t = useTranslations('common');
  const [reason, setReason] = useState('');
  useEffect(() => {
    if (open) setReason('');
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title={title} footer={<Button full loading={busy} disabled={reason.trim().length < 2} onPress={() => onSubmit(reason.trim())}>{cta ?? t('confirm')}</Button>}>
      <View style={{ gap: 14, paddingBottom: 18 }}>
        <Input label={t('reason')} value={reason} onChangeText={setReason} multiline />
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}

const s = StyleSheet.create({
  inputRow: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, fontSize: 16, minHeight: 46, paddingHorizontal: 0, paddingVertical: 8, includeFontPadding: false },
  focus: { position: 'absolute', left: 0, right: 0, bottom: -1, height: 1, transformOrigin: 'left' },
  check: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 },
  boxSm: { width: 20, height: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  radio: { flexDirection: 'row', gap: 14, borderWidth: 1, padding: 18 },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  dotIn: { width: 9, height: 9, borderRadius: 5 },
  select: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, borderBottomWidth: 1 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 10, marginHorizontal: GUTTER, borderBottomWidth: hair },
  source: { flexDirection: 'row', alignItems: 'center', gap: 18, minHeight: 60, borderBottomWidth: hair },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  photo: { width: 84, height: 108 },
  center: { alignItems: 'center', justifyContent: 'center' },
  first: { position: 'absolute', top: 5, left: 5, paddingHorizontal: 5 },
  photoBar: { flexDirection: 'row', gap: 8 },
  file: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, minHeight: 58, paddingHorizontal: 16, paddingVertical: 10 },
});

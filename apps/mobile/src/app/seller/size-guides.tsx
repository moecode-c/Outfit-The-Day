import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { api, del, post, put } from '@/lib/api';
import { useAction, useAttempt, useLoad } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { SizeTable } from '@/shop/size-table';
import { Button, confirm, Empty, ErrorText, I18nInput, Icon, IconButton, Input, Label, Screen, Select, Sheet, Tap, TextLink } from '@/ui';

export default function SizeGuides() {
  const t = useTranslations('seller');
  const tc = useTranslations('common');
  const attempt = useAttempt();
  const q = useLoad<any[]>(() => api('/seller/size-guides'), []);
  const [editing, setEditing] = useState<any>(null);
  return (
    <Screen load={q} large={t('sizeGuides')} fallback="/seller/more" right={<IconButton name="plus" label={t('newGuide')} onPress={() => setEditing({})} />}>
      {q.data && !q.data.length && <Empty icon="ruler" action={<Button onPress={() => setEditing({})}>{t('newGuide')}</Button>}>{tc('empty')}</Empty>}
      <View style={{ gap: 44 }}>
        {q.data?.map((g) => (
          <View key={g._id} style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
              <Label style={{ flex: 1 }}>{g.name} · {g.unit}</Label>
              <TextLink onPress={() => setEditing(g)}>{tc('edit')}</TextLink>
              <TextLink tone="muted" onPress={() => attempt(async () => { if (await confirm(`${tc('delete')}?`, { text: g.name, yes: tc('delete'), no: tc('cancel') })) { await del(`/seller/size-guides/${g._id}`); await q.reload(); } })}>{tc('delete')}</TextLink>
            </View>
            <SizeTable guide={g} />
          </View>
        ))}
      </View>
      {editing && <GuideSheet guide={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); void q.reload(); }} />}
    </Screen>
  );
}

const CELL = 92;

function GuideSheet({ guide, onClose, onSaved }: { guide: any; onClose: () => void; onSaved: () => void }) {
  const t = useTranslations('seller');
  const ta = useTranslations('app');
  const tc = useTranslations('common');
  const [name, setName] = useState(guide.name ?? '');
  const [unit, setUnit] = useState<string>(guide.unit ?? 'cm');
  const [cols, setCols] = useState<string[]>(guide.columns ?? ['Size', 'Bust', 'Waist', 'Hips']);
  const [rows, setRows] = useState<string[][]>(guide.rows ?? [['S', '', '', ''], ['M', '', '', ''], ['L', '', '', '']]);
  const [notes, setNotes] = useState(guide.notes ?? { en: '', ar: '' });
  const { busy, error, run } = useAction();
  const save = () =>
    run(async () => {
      const body = { name, unit, columns: cols, rows, notes };
      if (guide._id) await put(`/seller/size-guides/${guide._id}`, body);
      else await post('/seller/size-guides', body);
      onSaved();
    });
  const x = (onPress: () => void, label: string) => <Tap onPress={onPress} hitSlop={6} accessibilityLabel={label} style={{ height: 34, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={13} /></Tap>;
  return (
    <Sheet open tall onClose={onClose} title={guide._id ? tc('edit') : t('newGuide')} footer={<Button full loading={busy} disabled={!name.trim()} onPress={() => void save()}>{tc('save')}</Button>}>
      <View style={{ gap: 26, paddingBottom: 26 }}>
        <Input label={t('guideName')} value={name} onChangeText={setName} />
        <Select label={t('unit')} value={unit} onChange={setUnit} options={[{ value: 'cm', label: 'cm' }, { value: 'in', label: 'in' }]} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {cols.map((v, i) => (
                <View key={i} style={{ width: CELL }}>
                  {cols.length > 1 ? x(() => { setCols(cols.filter((_, k) => k !== i)); setRows(rows.map((r) => r.filter((_, k) => k !== i))); }, `${tc('remove')} ${ta('column', { n: i + 1 })}`) : null}
                  <Input box accessibilityLabel={ta('column', { n: i + 1 })} value={v} onChangeText={(s) => setCols(cols.map((y, k) => (k === i ? s : y)))} />
                </View>
              ))}
            </View>
            {rows.map((r, ri) => (
              <View key={ri} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                {cols.map((_, ci) => <View key={ci} style={{ width: CELL }}><Input box accessibilityLabel={`${ta('row', { n: ri + 1 })}, ${cols[ci]}`} value={r[ci] ?? ''} onChangeText={(s) => setRows(rows.map((row, i) => (i === ri ? cols.map((_c, k) => (k === ci ? s : (row[k] ?? ''))) : row)))} /></View>)}
                <View style={{ width: 34 }}>{x(() => setRows(rows.filter((_, k) => k !== ri)), ta('duplicateRow'))}</View>
              </View>
            ))}
          </View>
        </ScrollView>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24, rowGap: 14 }}>
          <TextLink onPress={() => setRows([...rows, cols.map(() => '')])}>{`+ ${t('addRow')}`}</TextLink>
          {cols.length < 12 && <TextLink onPress={() => { setCols([...cols, '']); setRows(rows.map((r) => [...r, ''])); }}>{`+ ${t('addColumn')}`}</TextLink>}
        </View>
        <I18nInput label={tc('notes')} value={notes} onChange={setNotes} textarea />
        <ErrorText error={error} />
      </View>
    </Sheet>
  );
}

import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { gated } from '@/panel/gate';
import { cairoDay } from '@/panel/kit';
import { DateInput, DownloadButton, Failed, hair, Label, ListSkeleton, Screen, Select, T, Tabs, useShown } from '@/ui';

type Kind = 'sales' | 'commission' | 'coupons' | 'returns';

function AdminReports() {
  const t = useTranslations('admin');
  const tc = useTranslations('common');
  const c = useColors();
  const [kind, setKind] = useState<Kind>('sales');
  const [by, setBy] = useState('seller');
  const [from, setFrom] = useState(() => cairoDay(new Date(Date.now() - 30 * 86_400_000)));
  const [to, setTo] = useState(() => cairoDay(new Date()));
  const query = `from=${from}&to=${to}${kind === 'sales' ? `&by=${by}` : ''}`;
  const q = useLoad<{ header: string[]; rows: any[][] }>(() => api(`/admin/reports/${kind}?${query}`), [kind, query]);
  const d = q.data;
  const rows = useShown<any[]>(d?.rows, 60);
  return (
    <Screen large={t('reports')} fallback="/admin/more">
      <Tabs value={kind} onChange={setKind} options={(['sales', 'commission', 'coupons', 'returns'] as const).map((k) => ({ value: k, label: t(`report.${k}`) }))} />
      <View style={{ gap: 22 }}>
        <View style={{ flexDirection: 'row', gap: 16 }}><View style={{ flex: 1 }}><DateInput label={tc('from')} value={from} onChange={setFrom} /></View><View style={{ flex: 1 }}><DateInput label={tc('to')} value={to} onChange={setTo} /></View></View>
        {kind === 'sales' && <Select label={t('groupBy')} value={by} onChange={setBy} options={[{ value: 'seller', label: t('byBrand') }, { value: 'category', label: t('byCategory') }, { value: 'day', label: t('byDay') }]} />}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}><DownloadButton path={`/admin/reports/${kind}?${query}&format=xlsx`} name={`otd-${kind}.xlsx`}>Excel</DownloadButton></View>
          <View style={{ flex: 1 }}><DownloadButton path={`/admin/reports/${kind}?${query}&format=csv`} name={`otd-${kind}.csv`}>CSV</DownloadButton></View>
        </View>
        {q.loading ? <ListSkeleton rows={4} /> : q.error || !d ? <Failed error={q.error} onRetry={q.retry} /> : (
          <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={{ flexGrow: 1 }}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: c.ink }}>{d.header.map((h, i) => <View key={i} style={{ width: i ? 116 : 150, paddingVertical: 10, paddingEnd: 12 }}><Label size={9.5}>{h}</Label></View>)}</View>
              {rows.shown.map((r, i) => <View key={i} style={{ flexDirection: 'row', borderBottomWidth: hair, borderColor: c.line }}>{r.map((x, k) => <View key={k} style={{ width: k ? 116 : 150, paddingVertical: 12, paddingEnd: 12 }}><T size={13.5}>{typeof x === 'number' ? x.toLocaleString('en-US', { maximumFractionDigits: 2 }) : x}</T></View>)}</View>)}
              {!d.rows.length && <T tone="muted" style={{ paddingVertical: 40 }}>{tc('empty')}</T>}
              {rows.more && <T underline onPress={rows.more} style={{ paddingVertical: 18 }}>{tc('more')}</T>}
            </View>
          </ScrollView>
        )}
      </View>
    </Screen>
  );
}
export default gated(AdminReports);

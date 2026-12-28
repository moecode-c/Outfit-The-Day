import { ScrollView, View } from 'react-native';
import { useColors } from '@/lib/theme';
import { hair, Label, T } from '@/ui';

/** Measurements, wider than the phone when they need to be. */
export function SizeTable({ guide }: { guide: any }) {
  const c = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: c.ink }}>{guide.columns.map((x: string, i: number) => <View key={i} style={{ flex: 1, minWidth: 74, paddingVertical: 10, paddingEnd: 10 }}><Label size={9.5}>{x}</Label></View>)}</View>
        {guide.rows.map((r: string[], i: number) => <View key={i} style={{ flexDirection: 'row', borderBottomWidth: hair, borderColor: c.line }}>{guide.columns.map((_: string, k: number) => <View key={k} style={{ flex: 1, minWidth: 74, paddingVertical: 12, paddingEnd: 10 }}><T size={14} weight={k ? 400 : 600}>{r[k]}</T></View>)}</View>)}
      </View>
    </ScrollView>
  );
}

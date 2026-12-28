import { useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { errorText } from '@otd/shared';
import * as Sharing from 'expo-sharing';
import { download, fetchToCache } from '@/lib/files';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { IconButton } from './core';
import { Icon, type IconName } from './icon';
import { Tap } from './tap';
import { Label } from './text';
import { toast } from './toast';

/**
 * Proofs, ID papers and return photos are only served to the people allowed to see them, so they are fetched
 * with the session. Pictures open here; documents go to the phone's own viewer.
 */
export function FileLink({ path, children, icon = 'eye' }: { path: string; children: React.ReactNode; icon?: IconName }) {
  const c = useColors();
  const t = useTranslations('nav');
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [uri, setUri] = useState<string | null>(null);
  const openIt = async () => {
    setBusy(true);
    try {
      const f = await fetchToCache(path, path.split('/').pop());
      if (f.type.startsWith('image/')) setUri(f.uri);
      else await Sharing.shareAsync(f.uri, { mimeType: f.type });
    } catch (e) {
      toast(errorText(e, locale));
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Tap onPress={() => void openIt()} disabled={busy} hitSlop={8} dim={0.5} style={s.link}>
        {busy ? <ActivityIndicator size="small" color={c.ink} /> : <Icon name={icon} size={17} />}
        <Label underline style={{ flexShrink: 1 }}>{children}</Label>
      </Tap>
      <Modal visible={!!uri} animationType="fade" onRequestClose={() => setUri(null)} statusBarTranslucent navigationBarTranslucent>
        <View style={{ flex: 1, backgroundColor: '#0a0a0a' }}>
          {uri && <Image source={{ uri }} style={{ flex: 1 }} contentFit="contain" />}
          <View style={{ position: 'absolute', top: insets.top + 4, right: 8 }}><IconButton name="close" color="#ffffff" label={t('close')} onPress={() => setUri(null)} /></View>
        </View>
      </Modal>
    </>
  );
}

/** Gets a PDF or spreadsheet and hands it to the phone to save, send or open. */
export function DownloadButton({ path, name, children, compact }: { path: string; name: string; children?: React.ReactNode; compact?: boolean }) {
  const c = useColors();
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await download(path, name);
    } catch (e) {
      toast(errorText(e, locale));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Tap onPress={() => void go()} disabled={busy} style={[s.dl, { borderColor: c.ink }, compact && { minHeight: 36, paddingHorizontal: 12 }]} testID={`download-${name}`}>
      {busy ? <ActivityIndicator size="small" color={c.ink} /> : <Icon name="download" size={16} />}
      <Label>{children}</Label>
    </Tap>
  );
}
const s = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36, alignSelf: 'flex-start' },
  dl: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, minHeight: 46, paddingHorizontal: 16 },
});

import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { api, bytes } from './api';

export type Picked = { uri: string; name: string };

const MB8 = 8 * 1024 * 1024;

/**
 * iPhone photos are HEIC, which the API does not accept; `quality` below 1 makes the picker hand over a
 * JPEG. It also keeps camera photos well under the 8 MB limit.
 */
const IMAGE: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85, exif: false };

const named = (a: ImagePicker.ImagePickerAsset, i: number): Picked => {
  const ext = /\.(jpe?g|png|webp)$/i.exec(a.uri)?.[1]?.toLowerCase() ?? 'jpg';
  return { uri: a.uri, name: `photo-${Date.now()}-${i}.${ext}` };
};

export async function pickPhotos(limit = 1): Promise<Picked[]> {
  const r = await ImagePicker.launchImageLibraryAsync({ ...IMAGE, allowsMultipleSelection: limit > 1, selectionLimit: limit });
  return r.canceled ? [] : r.assets.slice(0, limit).map(named);
}

/** Null when the person refused the camera. */
export async function takePhoto(): Promise<Picked[] | null> {
  const p = await ImagePicker.requestCameraPermissionsAsync();
  if (!p.granted) return null;
  const r = await ImagePicker.launchCameraAsync(IMAGE);
  return r.canceled ? [] : r.assets.map(named);
}

export async function pickDocument(): Promise<Picked[]> {
  const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'], copyToCacheDirectory: true });
  return r.canceled ? [] : r.assets.map((a) => ({ uri: a.uri, name: a.name }));
}

export async function upload(p: Picked, visibility: 'public' | 'private' = 'public'): Promise<{ key: string; url: string }> {
  const file = new File(p.uri);
  if ((file.size ?? 0) > MB8) throw new Error('File too large (max 8MB)');
  const fd = new FormData();
  fd.append('file', file as unknown as Blob, p.name);
  return api(`/files?visibility=${visibility}`, { method: 'POST', body: fd });
}

const EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'text/csv': 'csv',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
};

/** Fetches a protected file into the app's temporary folder. */
export async function fetchToCache(path: string, name?: string): Promise<{ uri: string; type: string }> {
  const f = await bytes(path.replace(/^\/api/, ''));
  const ext = EXT[f.type] ?? 'bin';
  const base = (name ?? f.name ?? 'otd').replace(/\.[a-z0-9]+$/i, '').replace(/[^\w-]+/g, '-');
  const file = new File(Paths.cache, `${base}.${ext}`);
  if (file.exists) file.delete();
  file.create();
  file.write(f.data);
  return { uri: file.uri, type: f.type };
}

/** Downloads a document and opens the phone's share/save screen. */
export async function download(path: string, name?: string) {
  const f = await fetchToCache(path, name);
  await Sharing.shareAsync(f.uri, { mimeType: f.type, dialogTitle: name });
}

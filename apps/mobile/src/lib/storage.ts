import AsyncStorage from '@react-native-async-storage/async-storage';

/** Small JSON values kept on the phone. A full or broken store must never stop the app. */
export async function load<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}
export async function save(key: string, value: unknown): Promise<void> {
  try {
    if (value === null || value === undefined) await AsyncStorage.removeItem(key);
    else await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

/** Where to open after a restart the app asked for itself (see +native-intent). */
export const REOPEN = 'otd-reopen';

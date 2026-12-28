import { setStringAsync } from 'expo-clipboard';

/** Whether it worked, for the "copied" message. */
export const copy = (s: string) => setStringAsync(s).catch(() => false);

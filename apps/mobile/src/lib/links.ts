import { router } from 'expo-router';
import { Linking } from 'react-native';

/**
 * Banners, notifications and emails carry addresses of the website ("/ar/account/orders/…").
 * The app has the same pages at the same addresses, only without the language in front.
 */
export function toAppPath(link: string): string | null {
  let path = link.trim();
  const site = /^(?:https?|otd):\/\/[^/]*(\/.*)?$/i.exec(path);
  if (site) path = site[1] ?? '/';
  if (!path.startsWith('/') || path.startsWith('//')) return null;
  return path.replace(/^\/(en|ar)(?=\/|\?|#|$)/, '') || '/';
}

/** Only addresses inside the app: a sign-in link must not be able to send people elsewhere. */
export const safeNext = (next: unknown): string | null => (typeof next === 'string' && /^\/(?!\/)/.test(next) ? next : null);

export function open(link: string | null | undefined) {
  if (!link) return;
  if (/^(mailto|tel):/i.test(link)) return void Linking.openURL(link).catch(() => {});
  if (/^https?:/i.test(link)) return void Linking.openURL(link).catch(() => {});
  const p = toAppPath(link);
  if (p) router.push(p as never);
}

import '@formatjs/intl-getcanonicallocales/polyfill.js';
import '@formatjs/intl-locale/polyfill.js';
import '@formatjs/intl-pluralrules/polyfill.js';
import '@formatjs/intl-pluralrules/locale-data/en.js';
import '@formatjs/intl-pluralrules/locale-data/ar.js';
import ar from '@otd/shared/messages/ar.json';
import en from '@otd/shared/messages/en.json';
import { reloadAppAsync } from 'expo';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { I18nManager } from 'react-native';
import { IntlProvider, useLocale as useIntlLocale, useTranslations as useIntl } from 'use-intl';
import arApp from '../../messages/ar.json';
import enApp from '../../messages/en.json';
import { load, REOPEN, save } from './storage';

export type Locale = 'en' | 'ar';
const KEY = 'otd-locale';
const MESSAGES = { en: { ...en, app: enApp }, ar: { ...ar, app: arApp } };

type T = ((key: string, values?: Record<string, any>) => string) & { has: (key: string) => boolean };
/** Same call as on the website, with keys as plain strings. */
export const useTranslations = (ns?: string) => useIntl(ns as never) as unknown as T;
export const useLocale = () => useIntlLocale() as Locale;

const Ctx = createContext<{ setLocale: (l: Locale) => Promise<void> }>({ setLocale: async () => {} });
export const useSetLocale = () => useContext(Ctx).setLocale;

/** Mirroring the layout is a native setting that only takes effect when the app starts again. */
async function applyDirection(l: Locale) {
  const rtl = l === 'ar';
  if (I18nManager.isRTL === rtl) return false;
  I18nManager.allowRTL(rtl);
  I18nManager.forceRTL(rtl);
  await reloadAppAsync('Language changed');
  return true;
}

export function I18nProvider({ children, onReady }: { children: React.ReactNode; onReady?: () => void }) {
  const [locale, set] = useState<Locale | null>(null);

  useEffect(() => {
    void (async () => {
      const saved = await load<Locale | null>(KEY, null);
      const l: Locale = saved ?? (getLocales()[0]?.languageCode === 'ar' ? 'ar' : 'en');
      const tried = await load<string | null>('otd-dir', null);
      if (I18nManager.isRTL !== (l === 'ar') && tried !== l) {
        await save('otd-dir', l); // once: if the phone will not mirror, show the app anyway
        if (await applyDirection(l)) return;
      }
      await save('otd-dir', null);
      set(l);
      onReady?.();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLocale = useCallback(async (l: Locale) => {
    await save(KEY, l);
    await save(REOPEN, { path: '/account', at: Date.now() }); // the app restarts on the page the choice was made from
    if (!(await applyDirection(l))) {
      await save(REOPEN, null);
      set(l);
    }
  }, []);
  const ctx = useMemo(() => ({ setLocale }), [setLocale]);

  if (!locale) return null;
  return (
    <Ctx.Provider value={ctx}>
      <IntlProvider locale={locale} messages={MESSAGES[locale] as any} timeZone="Africa/Cairo">
        {children}
      </IntlProvider>
    </Ctx.Provider>
  );
}

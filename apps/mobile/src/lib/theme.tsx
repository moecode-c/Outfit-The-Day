import * as SystemUI from 'expo-system-ui';
import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, useColorScheme } from 'react-native';
import { load, save } from './storage';

/** Editorial Monochrome: the website's palette. Strict black and white, no accent. */
const light = {
  canvas: '#ffffff', ink: '#0a0a0a', muted: '#525252', subtle: '#a3a3a3', line: '#e5e5e5', wash: '#f5f5f5', danger: '#9b2c2c',
  overlay: 'rgba(10,10,10,0.45)', glass: 'rgba(255,255,255,0.96)', dark: false,
};
const dark: typeof light = {
  canvas: '#0a0a0a', ink: '#fafafa', muted: '#a3a3a3', subtle: '#6b6b6b', line: '#262626', wash: '#141414', danger: '#f87171',
  overlay: 'rgba(0,0,0,0.65)', glass: 'rgba(10,10,10,0.96)', dark: true,
};
export type Colors = typeof light;
export type Mode = 'system' | 'light' | 'dark';

const Ctx = createContext<{ c: Colors; mode: Mode; setMode: (m: Mode) => void }>({ c: light, mode: 'system', setMode: () => {} });
export const useTheme = () => useContext(Ctx);
export const useColors = () => useContext(Ctx).c;

const KEY = 'otd-theme';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [mode, set] = useState<Mode>('system');
  useEffect(() => {
    void load<Mode>(KEY, 'system').then(set);
  }, []);
  const c = (mode === 'system' ? system === 'dark' : mode === 'dark') ? dark : light;
  useEffect(() => {
    Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode); // system dialogs and date pickers match too
  }, [mode]);
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(c.canvas).catch(() => {});
  }, [c]);
  const value = useMemo(
    () => ({
      c,
      mode,
      setMode: (m: Mode) => {
        set(m);
        void save(KEY, m);
      },
    }),
    [c, mode],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Page margin, shared by every screen. */
export const GUTTER = 20;

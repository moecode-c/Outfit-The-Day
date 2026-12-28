import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { I18nManager } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FONTS } from '@/lib/fonts';
import { I18nProvider } from '@/lib/i18n';
import { StoreProvider } from '@/lib/store';
import { ThemeProvider, useColors } from '@/lib/theme';
import { Toaster } from '@/ui';

export { ErrorBoundary } from '@/shop/error-boundary';

void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Root() {
  const [fonts, fontError] = useFonts(FONTS);
  const [ready, setReady] = useState(false);
  const show = ready && (fonts || !!fontError); // a font that fails to load must not leave a blank app
  useEffect(() => {
    if (show) void SplashScreen.hideAsync().catch(() => {});
  }, [show]);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <I18nProvider onReady={() => setReady(true)}>
            <ThemeProvider>
              <StoreProvider>{show ? <Pages /> : null}</StoreProvider>
            </ThemeProvider>
          </I18nProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Pages() {
  const c = useColors();
  const slide = I18nManager.isRTL ? 'slide_from_left' : 'slide_from_right';
  return (
    <>
      <StatusBar style={c.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, animation: slide, animationDuration: 260, contentStyle: { backgroundColor: c.canvas } }}>
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="seller" options={{ animation: 'fade' }} />
        <Stack.Screen name="admin" options={{ animation: 'fade' }} />
        <Stack.Screen name="search" options={{ animation: 'fade' }} />
        <Stack.Screen name="login" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="register" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
      <Toaster />
    </>
  );
}

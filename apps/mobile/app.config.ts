import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * EXPO_PUBLIC_API_URL is the address of the API (e.g. https://api.example.com), built into the app.
 * Left empty in development: the app then uses port 4000 of the computer running Metro.
 */
const API = process.env.EXPO_PUBLIC_API_URL ?? '';
/** The stores refuse a build whose number is not higher than the last one; the release workflow counts it up. */
const build = Number(process.env.BUILD_NUMBER) || 1;
const release = process.env.APP_ENV === 'production';
if (release && !/^https:\/\//.test(API)) throw new Error('EXPO_PUBLIC_API_URL must be the https address of the API in a production build');

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'OTD',
  slug: 'otd',
  version: '1.0.0',
  orientation: 'portrait',
  scheme: 'otd',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  ios: {
    bundleIdentifier: process.env.APP_ID ?? 'com.outfittheday.app',
    buildNumber: String(build),
    supportsTablet: false,
    infoPlist: { ITSAppUsesNonExemptEncryption: false, CFBundleAllowMixedLocalizations: true },
  },
  android: {
    package: process.env.APP_ID ?? 'com.outfittheday.app',
    versionCode: build,
    adaptiveIcon: { backgroundColor: '#0a0a0a', foregroundImage: './assets/images/adaptive.png', monochromeImage: './assets/images/adaptive.png' },
    // Not needed: photos are chosen in the system picker, and nothing is recorded.
    blockedPermissions: ['android.permission.RECORD_AUDIO', 'android.permission.READ_EXTERNAL_STORAGE', 'android.permission.WRITE_EXTERNAL_STORAGE', 'android.permission.SYSTEM_ALERT_WINDOW'],
  },
  plugins: [
    'expo-router',
    ['expo-splash-screen', { backgroundColor: '#ffffff', image: './assets/images/splash.png', imageWidth: 160, dark: { backgroundColor: '#0a0a0a', image: './assets/images/splash-dark.png' } }],
    ['expo-image-picker', { photosPermission: 'OTD uses your photos when you add payment proofs, return photos or product pictures.', cameraPermission: 'OTD uses the camera when you take payment proofs, return photos or product pictures.', microphonePermission: false }],
    ['expo-localization', { supportedLocales: ['en', 'ar'], supportsRTL: true }],
    // Plain http only when the app was deliberately pointed at such an address (local test builds).
    ['expo-build-properties', { android: { usesCleartextTraffic: API.startsWith('http://') } }],
    './plugins/windows-long-paths.js',
    './plugins/release-signing.js',
    'expo-font',
    'expo-sharing',
    '@react-native-community/datetimepicker',
  ],
  ...(process.env.EAS_PROJECT_ID ? { extra: { eas: { projectId: process.env.EAS_PROJECT_ID } } } : {}),
  experiments: { typedRoutes: false, reactCompiler: false },
});

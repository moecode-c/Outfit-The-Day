import type { ErrorBoundaryProps } from 'expo-router';
import { I18nManager, Pressable, Text, View } from 'react-native';

/** The last net under every page. It leans on nothing that could itself be broken. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const ar = I18nManager.isRTL;
  return (
    <View style={{ flex: 1, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center', padding: 32, gap: 20 }}>
      <Text style={{ fontSize: 26, color: '#0a0a0a', textAlign: 'center' }}>{ar ? 'حدث خطأ ما' : 'Something went wrong'}</Text>
      <Text style={{ fontSize: 15, color: '#525252', textAlign: 'center' }}>{ar ? 'يرجى المحاولة مرة أخرى.' : 'Please try again.'}</Text>
      <Pressable accessibilityRole="button" onPress={() => void retry()} style={{ backgroundColor: '#0a0a0a', paddingHorizontal: 28, paddingVertical: 16 }}>
        <Text style={{ color: '#ffffff' }}>{ar ? 'حاول مرة أخرى' : 'Try again'}</Text>
      </Pressable>
    </View>
  );
}

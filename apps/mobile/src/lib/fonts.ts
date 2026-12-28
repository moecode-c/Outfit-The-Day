import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { NotoNaskhArabic_500Medium } from '@expo-google-fonts/noto-naskh-arabic/500Medium';
import { PlayfairDisplay_400Regular } from '@expo-google-fonts/playfair-display/400Regular';
import { PlayfairDisplay_400Regular_Italic } from '@expo-google-fonts/playfair-display/400Regular_Italic';

export const FONTS = {
  IBMPlexSansArabic_400Regular,
  IBMPlexSansArabic_500Medium,
  IBMPlexSansArabic_600SemiBold,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  NotoNaskhArabic_500Medium,
  PlayfairDisplay_400Regular,
  PlayfairDisplay_400Regular_Italic,
};

export type Weight = 400 | 500 | 600;
const LATIN: Record<Weight, string> = { 400: 'Inter_400Regular', 500: 'Inter_500Medium', 600: 'Inter_600SemiBold' };
const ARABIC: Record<Weight, string> = { 400: 'IBMPlexSansArabic_400Regular', 500: 'IBMPlexSansArabic_500Medium', 600: 'IBMPlexSansArabic_600SemiBold' };

export const isArabic = (s: string) => /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFEFF]/.test(s);
export const sans = (arabic: boolean, w: Weight = 400) => (arabic ? ARABIC : LATIN)[w];
export const serif = (arabic: boolean, italic = false) => (arabic ? 'NotoNaskhArabic_500Medium' : italic ? 'PlayfairDisplay_400Regular_Italic' : 'PlayfairDisplay_400Regular');

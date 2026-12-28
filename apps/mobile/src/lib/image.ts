import { imgUrl as url, type Width } from '@otd/shared';
import { PixelRatio } from 'react-native';
import { UPLOADS_URL, WEB_URL } from './config';

/** The smallest stored copy that is still sharp at `dp` points wide on this screen. */
export function imgUrl(src: string | null | undefined, dp = 400): string {
  // Above 2x the eye cannot tell in a photo, and phones pay for the bytes.
  const px = dp * Math.min(PixelRatio.get(), 2);
  const width: Width = px <= 440 ? 400 : px <= 900 ? 800 : 1600;
  const out = url(src, width, UPLOADS_URL);
  return out.startsWith('/') ? `${WEB_URL}${out}` : out; // files that ship with the website
}

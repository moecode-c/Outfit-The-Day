/* eslint-disable @next/next/no-img-element -- images are resized at upload (see lib/image.ts), not by next/image */
import type { ComponentPropsWithRef } from 'react';
import { imgSrcSet, imgUrl, type Width } from '@/lib/image';

type Props = Omit<ComponentPropsWithRef<'img'>, 'src' | 'srcSet' | 'width'> & {
  src?: string | null;
  alt?: string;
} & (
    | { /** Fixed display size: one URL at this width. */ width: Width; sizes?: never }
    | { width?: never; /** Responsive: the browser picks from srcset using these sizes. */ sizes: string }
  );

/**
 * <img> that downloads a copy sized for where it is shown, and lazy-loads unless told otherwise
 * (pass loading="eager" for images visible on first paint).
 */
export function Img({ src, width, sizes, alt = '', loading = 'lazy', ...rest }: Props) {
  if (!src) return null;
  if (width) return <img src={imgUrl(src, width)} alt={alt} loading={loading} decoding="async" {...rest} />;
  const srcSet = imgSrcSet(src);
  return <img src={imgUrl(src, srcSet ? 800 : undefined)} srcSet={srcSet} sizes={srcSet ? sizes : undefined} alt={alt} loading={loading} decoding="async" {...rest} />;
}

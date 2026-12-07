'use client';
import { useEffect, useRef, useState } from 'react';
import { cx } from '@/lib/format';
import { Img } from './Img';

/**
 * An image that is only revealed when a mouse hovers the nearest `.group` ancestor, so it is not
 * downloaded until then. Touch screens, which cannot hover, never download it.
 * `className` should start hidden (opacity-0 with a transition); it fades in once loaded.
 */
export function HoverImg({ src, sizes, className }: { src?: string | null; sizes: string; className?: string }) {
  const marker = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const group = marker.current?.closest('.group');
    if (!group || hovered) return;
    const onEnter = (e: Event) => {
      if ((e as PointerEvent).pointerType === 'mouse') setHovered(true);
    };
    group.addEventListener('pointerenter', onEnter);
    return () => group.removeEventListener('pointerenter', onEnter);
  }, [hovered]);

  if (!src) return null;
  if (!hovered) return <span ref={marker} hidden />;
  return (
    <Img
      src={src}
      sizes={sizes}
      loading="eager"
      ref={(el) => {
        // A cached image can finish before React attaches onLoad.
        if (el?.complete && el.naturalWidth) setLoaded(true);
      }}
      onLoad={() => setLoaded(true)}
      className={cx(className, loaded && 'group-hover:opacity-100')}
    />
  );
}

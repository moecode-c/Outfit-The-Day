/**
 * Image URLs sized for where they are shown.
 *
 * Uploaded images are stored as `<uuid>.webp` (full size, at most 1600px wide) plus `<uuid>-w400.webp`
 * and `<uuid>-w800.webp` (see apps/api/src/modules/images.ts). Images saved before that, in other
 * formats, have no smaller copies and are left as they are. Seed photos from Unsplash and picsum are
 * resized by those services through their URL.
 *
 * Each app passes where uploads are served from: the web a path on its own site (or a CDN), the mobile
 * app the full address of the API (or the same CDN).
 */
export const WIDTHS = [400, 800, 1600] as const;
export type Width = (typeof WIDTHS)[number];

const UPLOAD = /^\/uploads\/([0-9a-f-]{36})\.(webp|jpg|png|avif)$/;
const PICSUM = /^(https:\/\/picsum\.photos\/seed\/[^/]+\/)(\d{1,5})\/(\d{1,5})(\D.*)?$/;

/** URL of `src` at roughly `width` CSS pixels wide (the full image when omitted). */
export function imgUrl(src: string | null | undefined, width?: Width, uploads = '/uploads'): string {
  if (!src) return '';
  const base = uploads.endsWith('/') ? uploads.slice(0, -1) : uploads;
  const up = UPLOAD.exec(src);
  if (up) {
    const [, id, ext] = up;
    return ext === 'webp' && width && width < 1600 ? `${base}/${id}-w${width}.webp` : `${base}/${id}.${ext}`;
  }
  if (!width) return src;
  const pic = PICSUM.exec(src);
  if (pic) {
    const [, head, w, h, tail] = pic;
    return `${head}${width}/${Math.round((width * Number(h)) / Number(w))}${tail ?? ''}`;
  }
  if (src.startsWith('https://images.unsplash.com/')) {
    try {
      const u = new URL(src);
      const w = Number(u.searchParams.get('w'));
      const h = Number(u.searchParams.get('h'));
      if (w && h) u.searchParams.set('h', String(Math.round((width * h) / w)));
      u.searchParams.set('w', String(width));
      if (!u.searchParams.has('auto')) u.searchParams.set('auto', 'format');
      return u.toString();
    } catch {
      return src;
    }
  }
  return src;
}

/** `srcset` for images that come in several widths; undefined for any other image. */
export function imgSrcSet(src: string | null | undefined, uploads = '/uploads'): string | undefined {
  if (!src) return undefined;
  const up = UPLOAD.exec(src);
  const sized = up ? up[2] === 'webp' : PICSUM.test(src) || src.startsWith('https://images.unsplash.com/');
  return sized ? WIDTHS.map((w) => `${imgUrl(src, w, uploads)} ${w}w`).join(', ') : undefined;
}

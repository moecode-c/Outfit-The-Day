import { imgSrcSet as srcSet, imgUrl as url, type Width } from '@otd/shared';

/**
 * Image URLs sized for where they are shown (packages/shared/src/image.ts, shared with the mobile app).
 *
 * NEXT_PUBLIC_UPLOADS_URL points uploads at a CDN (e.g. https://media.example.com, a public R2
 * bucket's custom domain) so image bytes never pass through the web or API servers.
 */
const UPLOADS = process.env.NEXT_PUBLIC_UPLOADS_URL || '/uploads';

export { WIDTHS } from '@otd/shared';
export type { Width };
export const imgUrl = (src: string | null | undefined, width?: Width) => url(src, width, UPLOADS);
export const imgSrcSet = (src: string | null | undefined) => srcSet(src, UPLOADS);

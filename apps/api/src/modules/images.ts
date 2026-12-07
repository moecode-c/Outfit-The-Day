import sharp from 'sharp';

/**
 * Public images are stored as WebP in a few widths so pages can download only the size they show.
 * `<uuid>.webp` is the full image (at most MAX_WIDTH wide) and `<uuid>-w<width>.webp` the smaller
 * copies. apps/web/src/lib/image.ts builds the same names, so keep the two in step.
 */
export const MAX_WIDTH = 1600;
export const VARIANT_WIDTHS = [400, 800] as const;

export type Rendition = { suffix: string; body: Buffer; width: number };

// A 50-megapixel cap stops "decompression bomb" uploads from exhausting memory.
const MAX_INPUT_PIXELS = 50_000_000;

export async function renditions(input: Buffer): Promise<Rendition[]> {
  // rotate() applies the EXIF orientation; sharp drops all metadata (camera, GPS) on output.
  const source = sharp(input, { failOn: 'error', limitInputPixels: MAX_INPUT_PIXELS }).rotate();
  const sizes = [
    { suffix: '', width: MAX_WIDTH, quality: 82 },
    ...VARIANT_WIDTHS.map((w) => ({ suffix: `-w${w}`, width: w, quality: w <= 400 ? 74 : 78 })),
  ];
  return Promise.all(
    sizes.map(async ({ suffix, width, quality }) => {
      const { data, info } = await source
        .clone()
        // Cap height too, so a very tall image cannot produce a huge file.
        .resize({ width, height: width * 2, fit: 'inside', withoutEnlargement: true })
        .webp({ quality, effort: 4 })
        .toBuffer({ resolveWithObject: true });
      return { suffix, body: data, width: info.width };
    }),
  );
}

/** For GET /uploads/<uuid>-w800.webp of an image saved before variants existed: <uuid>.webp. */
export const fullSizeKey = (key: string) => key.replace(/-w\d+(\.webp)$/, '$1');

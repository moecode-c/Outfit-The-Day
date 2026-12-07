import sharp from 'sharp';
import { fullSizeKey, MAX_WIDTH, renditions } from './images';

const photo = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 80 } } }).jpeg({ quality: 95 }).toBuffer();

describe('renditions', () => {
  it('makes a capped full size and smaller WebP copies', async () => {
    const out = await renditions(await photo(3000, 4000));
    expect(out.map((r) => [r.suffix, r.width])).toEqual([
      ['', MAX_WIDTH],
      ['-w400', 400],
      ['-w800', 800],
    ]);
    for (const r of out) {
      const meta = await sharp(r.body).metadata();
      expect(meta.format).toBe('webp');
      expect(meta.width).toBe(r.width);
      expect(meta.exif).toBeUndefined();
    }
  });

  it('never enlarges a small image', async () => {
    const out = await renditions(await photo(300, 400));
    expect(out.every((r) => r.width === 300)).toBe(true);
  });

  it('rejects bytes that are not an image', async () => {
    await expect(renditions(Buffer.from('89504e470d0a1a0a00000000', 'hex'))).rejects.toThrow();
  });
});

describe('fullSizeKey', () => {
  it('maps a smaller copy back to the full image', () => {
    expect(fullSizeKey('0b5e1a52-2d5c-4b8e-9b5a-6a3f1c2d4e5f-w800.webp')).toBe('0b5e1a52-2d5c-4b8e-9b5a-6a3f1c2d4e5f.webp');
    expect(fullSizeKey('0b5e1a52-2d5c-4b8e-9b5a-6a3f1c2d4e5f.webp')).toBe('0b5e1a52-2d5c-4b8e-9b5a-6a3f1c2d4e5f.webp');
  });
});

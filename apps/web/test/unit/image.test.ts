import { describe, expect, it } from 'vitest';
import { imgSrcSet, imgUrl } from '@/lib/image';

const id = '0b5e1a52-2d5c-4b8e-9b5a-6a3f1c2d4e5f';

describe('imgUrl', () => {
  it('picks the smaller copy of a WebP upload', () => {
    expect(imgUrl(`/uploads/${id}.webp`, 400)).toBe(`/uploads/${id}-w400.webp`);
    expect(imgUrl(`/uploads/${id}.webp`, 800)).toBe(`/uploads/${id}-w800.webp`);
    expect(imgUrl(`/uploads/${id}.webp`, 1600)).toBe(`/uploads/${id}.webp`);
    expect(imgUrl(`/uploads/${id}.webp`)).toBe(`/uploads/${id}.webp`);
  });

  it('leaves older uploads, which have no copies, at full size', () => {
    expect(imgUrl(`/uploads/${id}.jpg`, 400)).toBe(`/uploads/${id}.jpg`);
    expect(imgSrcSet(`/uploads/${id}.png`)).toBeUndefined();
  });

  it('resizes picsum and Unsplash photos keeping their aspect ratio', () => {
    expect(imgUrl('https://picsum.photos/seed/a/900/1200?grayscale', 400)).toBe('https://picsum.photos/seed/a/400/533?grayscale');
    const u = new URL(imgUrl('https://images.unsplash.com/photo-1?w=900&h=1200&fit=crop&auto=format&q=80', 800));
    expect(u.searchParams.get('w')).toBe('800');
    expect(u.searchParams.get('h')).toBe('1067');
    expect(u.searchParams.get('fit')).toBe('crop');
  });

  it('passes other URLs through untouched', () => {
    expect(imgUrl('/api/files/private/x.png', 400)).toBe('/api/files/private/x.png');
    expect(imgUrl('https://example.com/a.jpg', 400)).toBe('https://example.com/a.jpg');
    expect(imgUrl(undefined)).toBe('');
  });
});

describe('imgSrcSet', () => {
  it('lists every width for sized images', () => {
    expect(imgSrcSet(`/uploads/${id}.webp`)).toBe(`/uploads/${id}-w400.webp 400w, /uploads/${id}-w800.webp 800w, /uploads/${id}.webp 1600w`);
    expect(imgSrcSet('https://example.com/a.jpg')).toBeUndefined();
  });
});

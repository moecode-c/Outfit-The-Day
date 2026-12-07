import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('next-intl/middleware', () => ({ default: () => () => 'intl' }));
vi.mock('@/i18n/routing', () => ({ routing: {} }));
const { default: middleware, config } = await import('@/middleware');
const runs = (p: string) => config.matcher.some((m) => new RegExp(`^${m}$`).test(p));

describe('middleware matcher', () => {
  // Regression guard: a mis-escaped matcher once excluded every route, so Arabic never rendered.
  it.each(['/', '/en', '/ar', '/ar/brands', '/en/p/silk-slip-dress', '/ar/account/orders', '/women', '/api/products', '/api/auth/login'])('runs on %s', (p) => {
    expect(runs(p)).toBe(true);
  });

  it.each(['/api/files', '/api/files/private/a.pdf', '/uploads/a.png', '/_next/static/chunk.js', '/favicon.ico', '/robots.txt', '/_vercel/insights'])('skips %s', (p) => {
    expect(runs(p)).toBe(false);
  });
});

describe('requests forwarded to the API', () => {
  const SECRET = 's'.repeat(32);
  afterEach(() => vi.unstubAllEnvs());
  /** The headers the API receives (Next encodes them on the middleware response). */
  const forwarded = (headers: Record<string, string>) => {
    const res = middleware(new NextRequest('http://shop.test/api/products', { headers })) as unknown as Response;
    const get = (k: string) => res.headers.get(`x-middleware-request-${k}`);
    return { secret: get('x-otd-proxy-secret'), ip: get('x-otd-client-ip'), cookie: get('cookie') };
  };

  it('carry the shopper address and the secret, and keep the cookies', () => {
    vi.stubEnv('PROXY_SECRET', SECRET);
    expect(forwarded({ 'x-forwarded-for': '41.1.2.3, 10.0.0.1', cookie: 'otd_at=1' })).toEqual({ secret: SECRET, ip: '41.1.2.3', cookie: 'otd_at=1' });
    expect(forwarded({ 'x-real-ip': '41.9.9.9', 'x-forwarded-for': '1.1.1.1' }).ip).toBe('41.9.9.9');
  });

  it('never carry values a browser made up', () => {
    const fake = { 'x-otd-proxy-secret': 'guess', 'x-otd-client-ip': '6.6.6.6' };
    expect(forwarded(fake)).toMatchObject({ secret: null, ip: null });
    vi.stubEnv('PROXY_SECRET', SECRET);
    expect(forwarded({ ...fake, 'x-real-ip': '41.1.2.3' })).toMatchObject({ secret: SECRET, ip: '41.1.2.3' });
  });

  it('never carry the secret without an address', () => {
    vi.stubEnv('PROXY_SECRET', SECRET);
    expect(forwarded({})).toMatchObject({ secret: null, ip: null });
  });

  it('leave pages to the language middleware', () => {
    expect(middleware(new NextRequest('http://shop.test/ar/women'))).toBe('intl');
  });
});

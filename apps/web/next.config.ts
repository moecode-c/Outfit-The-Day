import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

// A deploy that forgot these would build fine and then point shoppers at localhost.
if (process.env.VERCEL) {
  const missing = ['API_URL', 'SITE_URL', 'PROXY_SECRET'].filter((k) => !process.env[k]);
  if (missing.length) throw new Error(`Missing environment variables: ${missing.join(', ')} (see apps/web/.env.example)`);
}

const API = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" },
];

const nextConfig: NextConfig = {
  // Lets the test build live beside a running dev server (.next) without clobbering it.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  transpilePackages: ['@otd/shared'],
  poweredByHeader: false,
  // The browser only ever talks to this origin, so auth cookies stay first-party.
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API}/api/:path*` },
      { source: '/uploads/:path*', destination: `${API}/uploads/:path*` },
    ];
  },
  // The API sets its own headers on what it serves.
  async headers() {
    return [{ source: '/((?!api|uploads).*)', headers: securityHeaders }];
  },
};

export default createNextIntlPlugin('./src/i18n/request.ts')(nextConfig);

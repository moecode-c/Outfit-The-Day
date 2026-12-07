import createMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { routing } from './i18n/routing';

const intl = createMiddleware(routing);

/**
 * Browser requests to /api are forwarded to the API by next.config.ts, so the API sees one address for
 * every shopper. Pass the shopper's own address along, with the secret that makes the API believe it;
 * otherwise everybody would share one rate limit. Values sent by the browser itself are dropped.
 */
function forwardToApi(req: NextRequest) {
  const headers = new Headers(req.headers);
  headers.delete('x-otd-proxy-secret');
  headers.delete('x-otd-client-ip');
  const secret = process.env.PROXY_SECRET;
  const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim();
  // Never the secret alone: without an address the API would treat the request as our own server.
  if (secret && ip) {
    headers.set('x-otd-proxy-secret', secret);
    headers.set('x-otd-client-ip', ip);
  }
  return NextResponse.next({ request: { headers } });
}

export default function middleware(req: NextRequest) {
  return req.nextUrl.pathname.startsWith('/api/') ? forwardToApi(req) : intl(req);
}

export const config = {
  matcher: [
    // Pages: skip the API proxy, Next internals and any path with a file extension.
    '/((?!api|uploads|_next|_vercel|.*\\..*).*)',
    // API calls, except file uploads and downloads (hosts limit the body size middleware may handle).
    '/api/((?!files).*)',
  ],
};

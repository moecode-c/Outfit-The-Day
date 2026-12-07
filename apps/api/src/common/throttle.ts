import { ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerGuard } from '@nestjs/throttler';
import { timingSafeEqual } from 'crypto';
import type { Request } from 'express';
import { ACCESS_COOKIE } from './auth';

/**
 * Who a request is counted against for rate limiting.
 *
 * Browsers never call the API directly: the web app forwards `/api/*`, so the address the API sees
 * is the web host's, shared by every shopper. The web app therefore adds the shopper's address and
 * a secret both apps know (PROXY_SECRET); the address is only believed when the secret matches.
 */
export const PROXY_SECRET_HEADER = 'x-otd-proxy-secret';
export const CLIENT_IP_HEADER = 'x-otd-client-ip';

const header = (req: Request, name: string) => {
  const v = req.headers[name];
  return typeof v === 'string' ? v : '';
};

/** Sent by our web app (server rendering, or a browser request it forwarded). */
export function fromWebApp(req: Request, secret = process.env.PROXY_SECRET): boolean {
  const sent = header(req, PROXY_SECRET_HEADER);
  return Boolean(secret) && sent.length === secret!.length && timingSafeEqual(Buffer.from(sent), Buffer.from(secret!));
}

@Injectable()
export class ClientThrottlerGuard extends ThrottlerGuard {
  private readonly jwt = new JwtService({});

  /** The web server rendering a page has no shopper address and is not limited. */
  protected shouldSkip(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request>();
    return Promise.resolve(fromWebApp(req) && !header(req, CLIENT_IP_HEADER));
  }

  protected getTracker(req: Record<string, any>): Promise<string> {
    const r = req as Request;
    if (fromWebApp(r)) return Promise.resolve(header(r, CLIENT_IP_HEADER));
    // File uploads and downloads are forwarded without those headers (see apps/web/src/middleware.ts)
    // but always come from a signed-in account.
    const token = r.cookies?.[ACCESS_COOKIE];
    if (token) {
      try {
        return Promise.resolve('user:' + this.jwt.verify<{ sub: string }>(token, { secret: process.env.JWT_ACCESS_SECRET }).sub);
      } catch {
        /* expired or invalid */
      }
    }
    return Promise.resolve(r.ip ?? '');
  }
}

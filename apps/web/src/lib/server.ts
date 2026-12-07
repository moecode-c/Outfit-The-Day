import 'server-only';
import { cookies } from 'next/headers';
import { unstable_rethrow } from 'next/navigation';

const API = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');

/**
 * Server-side fetch to the API (`auth` forwards the user's cookies so owners/admins can preview).
 * Null when the API answers "no". If it does not answer at all, `required` data throws: the visitor gets the
 * error page (or the last good copy of a cached page) instead of a false "not found" that search engines believe.
 */
export async function sapi<T = any>(path: string, opts: { revalidate?: number; auth?: boolean; required?: boolean } = {}): Promise<T | null> {
  try {
    const headers: Record<string, string> = {};
    // Server rendering comes from one address: the secret tells the API not to rate-limit it like a single visitor.
    if (process.env.PROXY_SECRET) headers['x-otd-proxy-secret'] = process.env.PROXY_SECRET;
    if (opts.auth) headers.cookie = (await cookies()).toString();
    const res = await fetch(`${API}/api${path}`, {
      headers,
      ...(opts.auth ? { cache: 'no-store' } : { next: { revalidate: opts.revalidate ?? 30 } }),
    });
    if (res.ok) return (await res.json()) as T;
    if (res.status < 500 && res.status !== 429) return null;
    throw new Error(`API answered ${res.status} for ${path.split('?')[0]}`);
  } catch (e) {
    unstable_rethrow(e); // Next.js uses exceptions to mark a page as dynamic
    // The shop can be built before its API is up; pages fill in on their first refresh.
    if (opts.required && process.env.NEXT_PHASE !== 'phase-production-build') throw e;
    return null;
  }
}

export const qs = (params: Record<string, any>) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : '';
};

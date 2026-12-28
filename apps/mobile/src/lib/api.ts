import { API_URL } from './config';

export class ApiError extends Error {
  constructor(
    public status: number,
    public data: any,
  ) {
    super(
      Array.isArray(data?.errors) && data.errors.length
        ? data.errors.map((e: any) => (e.path ? `${e.path}: ${e.message}` : e.message)).join(' · ')
        : typeof data?.message === 'string'
          ? data.message
          : `Request failed (${status})`,
    );
  }
}

/*
 * Sign-in works exactly as on the website: the API sets httpOnly cookies, which the phone's own
 * networking layer stores and sends back. The app never sees or stores the tokens. Requests that
 * change something echo the CSRF token, handed out by GET /auth/csrf.
 */
const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);
const TIMEOUT = 30_000;
const UPLOAD_TIMEOUT = 120_000;

async function send(path: string, init: RequestInit = {}, timeout = TIMEOUT): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeout);
  try {
    return await fetch(`${API_URL}/api${path}`, { credentials: 'include', ...init, signal: abort.signal });
  } catch {
    // Every phone words this differently; errorText() knows this one.
    throw new Error('Failed to fetch');
  } finally {
    clearTimeout(timer);
  }
}

let csrf: string | null = null;
let fetchingCsrf: Promise<string | null> | null = null;
async function csrfToken(force = false): Promise<string | null> {
  if (csrf && !force) return csrf;
  fetchingCsrf ??= send('/auth/csrf', { headers: { 'cache-control': 'no-store' } })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => (csrf = d?.token ?? null))
    .finally(() => (fetchingCsrf = null));
  return fetchingCsrf;
}
async function csrfHeaders(method = 'GET', force = false): Promise<Record<string, string>> {
  if (SAFE.has(method.toUpperCase())) return {};
  const t = await csrfToken(force);
  return t ? { 'x-csrf-token': t } : {};
}

/** Told when the session has really ended (not when the phone is merely offline). */
let onSignedOut: () => void = () => {};
export const setSignedOutHandler = (fn: () => void) => {
  onSignedOut = fn;
};

/** Refresh tokens work once, so requests that expire together share a single renewal. */
let refreshing: Promise<boolean> | null = null;
async function requestRefresh(): Promise<boolean> {
  let r = await send('/auth/refresh', { method: 'POST', headers: await csrfHeaders('POST') });
  if (r.status === 403) r = await send('/auth/refresh', { method: 'POST', headers: await csrfHeaders('POST', true) });
  if (r.status === 401) onSignedOut();
  return r.ok;
}
const refresh = () => (refreshing ??= requestRefresh().finally(() => (refreshing = null)));

/** On these a 401 is the answer (wrong password, dead link), not an expired session. */
const NO_REFRESH = /^\/auth\/(login|register|refresh|logout|csrf|forgot|reset|verify)\b/;

type Init = RequestInit & { json?: unknown };

/** The response of an authenticated request, after renewing the session or the CSRF token if needed. */
async function request(path: string, init: Init = {}): Promise<Response> {
  const { json, ...rest } = init;
  const upload = typeof FormData !== 'undefined' && rest.body instanceof FormData;
  const attempt = async (freshCsrf: boolean) =>
    send(
      path,
      {
        ...rest,
        headers: { ...(json !== undefined ? { 'content-type': 'application/json' } : {}), ...(await csrfHeaders(rest.method, freshCsrf)), ...(rest.headers as Record<string, string>) },
        body: json !== undefined ? JSON.stringify(json) : rest.body,
      },
      upload ? UPLOAD_TIMEOUT : TIMEOUT,
    );
  let res = await attempt(false);
  if (res.status === 401 && !NO_REFRESH.test(path) && (await refresh())) res = await attempt(false);
  if (res.status === 403 && !SAFE.has((rest.method ?? 'GET').toUpperCase())) {
    const data = parse(await res.text());
    if (data?.code !== 'CSRF') throw new ApiError(403, data);
    res = await attempt(true);
  }
  return res;
}

const parse = (text: string): any => {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return text;
  }
};

export async function api<T = any>(path: string, init: Init = {}): Promise<T> {
  const res = await request(path, init);
  const data = parse(await res.text().catch(() => Promise.reject(new Error('Failed to fetch'))));
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

/** The raw bytes of a private file or a generated document. */
export async function bytes(path: string): Promise<{ data: Uint8Array; type: string; name?: string }> {
  const res = await request(path);
  if (!res.ok) throw new ApiError(res.status, parse(await res.text()));
  const name = /filename="?([^";]+)"?/.exec(res.headers.get('content-disposition') ?? '')?.[1];
  return { data: new Uint8Array(await res.arrayBuffer()), type: (res.headers.get('content-type') ?? '').split(';')[0], name };
}

export const post = <T = any>(path: string, json?: unknown) => api<T>(path, { method: 'POST', json: json ?? {} });
export const put = <T = any>(path: string, json?: unknown) => api<T>(path, { method: 'PUT', json });
export const patch = <T = any>(path: string, json?: unknown) => api<T>(path, { method: 'PATCH', json });
export const del = <T = any>(path: string, json?: unknown) => api<T>(path, { method: 'DELETE', json });

export const qs = (params: Record<string, unknown>) => {
  const parts = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
};

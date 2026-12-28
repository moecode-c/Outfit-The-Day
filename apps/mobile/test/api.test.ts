type Call = { path: string; method: string; csrf?: string };
type Answer = { status?: number; body?: unknown } | 'offline';

/** A stand-in for the API: `answer` decides what each request gets. */
function server(answer: (c: Call, n: number) => Answer | undefined) {
  const calls: Call[] = [];
  (globalThis as any).fetch = jest.fn(async (url: string, init: any = {}) => {
    const c = { path: url.replace('https://api.test/api', ''), method: init.method ?? 'GET', csrf: init.headers?.['x-csrf-token'] };
    calls.push(c);
    await new Promise((r) => setTimeout(r, 1));
    const a = answer(c, calls.filter((x) => x.path === c.path).length) ?? (c.path === '/auth/csrf' ? { body: { token: `t${calls.filter((x) => x.path === c.path).length}` } } : { body: { ok: true } });
    if (a === 'offline') throw new TypeError('Network request failed');
    return new Response(a.body === undefined ? '' : JSON.stringify(a.body), { status: a.status ?? 200 });
  });
  return calls;
}
const fresh = () => {
  jest.resetModules();
  return require('@/lib/api') as typeof import('@/lib/api');
};
const paths = (calls: Call[]) => calls.map((c) => c.path);

describe('talking to the API', () => {
  it('sends the CSRF token only with requests that change something', async () => {
    const calls = server(() => undefined);
    const { api, post } = fresh();
    await api('/products');
    await post('/account/cart', {});
    await post('/account/cart', {});
    expect(paths(calls)).toEqual(['/products', '/auth/csrf', '/account/cart', '/account/cart']);
    expect(calls.map((c) => c.csrf)).toEqual([undefined, undefined, 't1', 't1']);
  });

  it('gets a new CSRF token once when the old one is refused', async () => {
    const calls = server((c, n) => (c.path === '/orders' && n === 1 ? { status: 403, body: { code: 'CSRF' } } : undefined));
    await expect(fresh().post('/orders', {})).resolves.toEqual({ ok: true });
    expect(calls.filter((c) => c.path === '/orders').map((c) => c.csrf)).toEqual(['t1', 't2']);
  });

  it('does not repeat a request that is simply not allowed', async () => {
    const calls = server((c) => (c.path === '/orders' ? { status: 403, body: { message: 'Forbidden' } } : undefined));
    await expect(fresh().post('/orders', {})).rejects.toMatchObject({ status: 403, message: 'Forbidden' });
    expect(calls.filter((c) => c.path === '/orders')).toHaveLength(1);
  });

  it('renews an expired session once for requests that fail together', async () => {
    let renewed = false;
    const calls = server((c) => {
      if (c.path === '/auth/refresh') renewed = true;
      else if (c.path !== '/auth/csrf' && !renewed) return { status: 401, body: { message: 'Unauthorized' } };
    });
    const { api } = fresh();
    await Promise.all([api('/orders'), api('/returns'), api('/notifications')]);
    expect(calls.filter((c) => c.path === '/auth/refresh')).toHaveLength(1); // refresh tokens work only once
  });

  it('reports the end of the session only when the server says so', async () => {
    let mode: Answer = 'offline';
    server((c) => (c.path === '/auth/refresh' ? mode : c.path === '/orders' ? { status: 401, body: {} } : undefined));
    const { api, setSignedOutHandler } = fresh();
    const out = jest.fn();
    setSignedOutHandler(out);
    await expect(api('/orders')).rejects.toThrow('Failed to fetch');
    expect(out).not.toHaveBeenCalled();
    mode = { status: 401, body: {} };
    await expect(api('/orders')).rejects.toMatchObject({ status: 401 });
    expect(out).toHaveBeenCalledTimes(1);
  });

  it('takes a wrong password as the answer, not as an expired session', async () => {
    const calls = server((c) => (c.path === '/auth/login' ? { status: 401, body: { message: 'Wrong email/phone or password' } } : undefined));
    await expect(fresh().post('/auth/login', {})).rejects.toThrow('Wrong email/phone or password');
    expect(paths(calls)).not.toContain('/auth/refresh');
  });

  it('builds query strings without empty values', () => {
    const { qs } = fresh();
    expect(qs({ q: 'a&b', page: 1, size: '', brand: null, min: 0 })).toBe('?q=a%26b&page=1&min=0');
    expect(qs({})).toBe('');
  });
});

// Checks a running site without changing anything in it:
//   SMOKE_API_URL=https://api.example.com SMOKE_WEB_URL=https://example.com node scripts/ci/smoke.mjs
// SMOKE_COMMIT: the API must run this commit (when its host tells it which one that is).  SMOKE_WAIT: seconds to keep trying.
const trim = (s) => (s ?? '').trim().replace(/\/+$/, '');
const API = trim(process.env.SMOKE_API_URL);
const WEB = trim(process.env.SMOKE_WEB_URL);
const commit = process.env.SMOKE_COMMIT ?? '';
const until = Date.now() + Number(process.env.SMOKE_WAIT ?? 0) * 1000;

const get = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: 'follow' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
};
const need = (ok, what) => {
  if (!ok) throw new Error(what);
};
const page = (path, ...parts) => [`website ${path}`, async () => {
  const html = await (await get(WEB + path)).text();
  for (const p of parts) need(html.includes(p), `"${p}" is missing from the page`);
}];

const checks = [
  ...(API ? [
    ['API health and database', async () => {
      const h = await (await get(`${API}/api/health`)).json();
      need(h.status === 'ok' && h.db === 'up', JSON.stringify(h));
      if (commit && h.commit) need(commit.startsWith(h.commit), `still running ${h.commit}`);
    }],
    ['API catalogue', async () => need(Array.isArray((await (await get(`${API}/api/products?limit=1`)).json()).items), 'no product list')],
    ['API security headers', async () => need((await get(`${API}/api/health`)).headers.get('x-content-type-options') === 'nosniff', 'missing')],
    ['private pages stay private', async () => need((await fetch(`${API}/api/admin/orders`, { signal: AbortSignal.timeout(30_000) })).status === 401, 'an unknown visitor was not refused')],
  ] : []),
  ...(WEB ? [
    page('/en', 'dir="ltr"'),
    page('/ar', 'dir="rtl"'),
    page('/en/women'),
    page('/sitemap.xml', '<urlset'),
    ['website reaches the API', async () => need((await (await get(`${WEB}/api/health`)).json()).db === 'up', 'the /api address of the website does not answer')],
  ] : []),
];
if (!checks.length) throw new Error('Set SMOKE_API_URL and/or SMOKE_WEB_URL');

let failed = 0;
for (const [name, run] of checks) {
  for (;;) {
    try {
      await run();
      console.log(`✓ ${name}`);
      break;
    } catch (e) {
      if (Date.now() < until) {
        await new Promise((r) => setTimeout(r, 10_000));
        continue;
      }
      failed++;
      console.log(`✗ ${name}: ${e.message}`);
      break;
    }
  }
}
process.exitCode = failed ? 1 : 0;

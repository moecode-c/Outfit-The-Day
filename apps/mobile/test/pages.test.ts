import fs from 'node:fs';
import path from 'node:path';
import sharedAr from '@otd/shared/messages/ar.json';
import sharedEn from '@otd/shared/messages/en.json';
import appAr from '../messages/ar.json';
import appEn from '../messages/en.json';

const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const src = path.resolve(__dirname, '../src');
/** "(site)/admin/orders/[id]/page.tsx" and "admin/orders/[id].tsx" are both "/admin/orders/[]". */
const route = (file: string, root: string) =>
  '/' + path.relative(root, file).replace(/\\/g, '/').replace(/\.tsx$/, '').split('/').filter((s) => !/^\(.*\)$/.test(s) && s !== 'page' && s !== 'index').map((s) => s.replace(/^\[.*\]$/, '[]')).join('/');

const mobile = new Set(walk(path.join(src, 'app')).filter((f) => /\.tsx$/.test(f) && !/[\\/][_+][^\\/]*$/.test(f)).map((f) => route(f, path.join(src, 'app'))));

describe('the same pages as the website', () => {
  it('has every page the website has', () => {
    const root = path.resolve(__dirname, '../../web/src/app/[locale]');
    const web = walk(root).filter((f) => /[\\/]page\.tsx$/.test(f)).map((f) => route(f, root));
    expect(web.length).toBeGreaterThan(50);
    expect(web.filter((r) => !mobile.has(r) && !r.includes('[...'))).toEqual([]);
  });

  it('only links to pages that exist', () => {
    const missing: string[] = [];
    for (const f of walk(src).filter((x) => /\.tsx?$/.test(x))) {
      for (const m of fs.readFileSync(f, 'utf8').matchAll(/(?:router\.(?:push|replace|navigate)|to=|href=|fallback=)\(?\{?(['"`])(\/[^'"`?#]*)/g)) {
        const r = m[2].replace(/\$\{[^}]*\}?/g, '[]').replace(/\/$/, '') || '/';
        const ok = [...mobile].some((p) => p === r || (p.split('/').length === r.split('/').length && p.split('/').every((s, i) => s === '[]' || r.split('/')[i] === '[]' || s === r.split('/')[i])));
        if (!ok) missing.push(`${path.relative(src, f)}: ${m[2]}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

type Tree = { [k: string]: string | Tree };
const flat = (t: Tree, pre = ''): Record<string, string> => Object.entries(t).reduce((a, [k, v]) => ({ ...a, ...(typeof v === 'string' ? { [pre + k]: v } : flat(v, `${pre}${k}.`)) }), {});
const EN = flat({ ...sharedEn, app: appEn } as Tree);
const AR = flat({ ...sharedAr, app: appAr } as Tree);
const args = (s: string) => [...s.matchAll(/\{\s*(\w+)\s*[,}]/g)].map((m) => m[1]).sort().join();

describe('translations', () => {
  it('exist in both languages with the same placeholders', () => {
    expect(Object.keys(AR).sort()).toEqual(Object.keys(EN).sort());
    expect(Object.keys(EN).filter((k) => args(EN[k]) !== args(AR[k]))).toEqual([]);
  });

  it('exist for every text the app asks for', () => {
    const missing: string[] = [];
    let checked = 0;
    for (const f of walk(src).filter((x) => /\.tsx?$/.test(x))) {
      const s = fs.readFileSync(f, 'utf8');
      const names = new Map<string, Set<string>>();
      for (const m of s.matchAll(/const\s+(\w+)\s*=\s*useTranslations\(\s*(?:'([\w.]*)')?\s*\)/g)) names.set(m[1], (names.get(m[1]) ?? new Set()).add(m[2] ?? ''));
      for (const [v, spaces] of names)
        for (const m of s.matchAll(new RegExp(`(?<![\\w.])${v}\\(\\s*'([\\w.]+)'`, 'g'))) {
          checked++;
          const keys = [...spaces].map((n) => (n ? `${n}.${m[1]}` : m[1]));
          if (!keys.some((k) => k in EN)) missing.push(`${path.relative(src, f)}: ${keys.join(' | ')}`);
        }
    }
    expect(checked).toBeGreaterThan(500);
    expect(missing).toEqual([]);
  });
});

import { useEffect, useSyncExternalStore } from 'react';
import { api } from '@/lib/api';

/** Lists that hardly change are fetched once and shared by all screens, then refreshed after ten minutes. */
function shared<T>(path: string, empty: T) {
  let data: T | null = null;
  let at = 0;
  let loading: Promise<void> | null = null;
  const subs = new Set<() => void>();
  const load = (force = false) => {
    if (loading || (!force && data && Date.now() - at < 600_000)) return loading ?? Promise.resolve();
    loading = api<T>(path)
      .then((d) => {
        data = d;
        at = Date.now();
        subs.forEach((s) => s());
      })
      .catch(() => {}) // the next screen that needs it asks again
      .finally(() => (loading = null));
    return loading;
  };
  const use = () => {
    const d = useSyncExternalStore((s) => (subs.add(s), () => void subs.delete(s)), () => data);
    useEffect(() => void load(), []);
    return d ?? empty;
  };
  return { use, load };
}

export type Cat = { _id: string; parent: string | null; name: any; slug: string; departments: string[]; image?: string };
const cats = shared<Cat[]>('/categories', []);
const config = shared<any>('/content/config', null);
const govs = shared<any[]>('/geo/governorates', []);
export const useCategories = cats.use;
export const loadCategories = cats.load;
export const useConfig = config.use;
export const useGovernorates = govs.use;
export const DEPTS = ['WOMEN', 'MEN', 'KIDS'] as const;

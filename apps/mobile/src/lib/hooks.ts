import { errorText } from '@otd/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { toast } from '@/ui/toast';
import { useLocale } from './i18n';

/**
 * Loads data for a screen, again when `deps` change, and quietly when the screen is returned to
 * (an order opened from a list may have changed). Only the newest answer counts.
 */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = [], opts: { focus?: boolean } = {}) {
  const locale = useLocale();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);
  const loaded = useRef(false);
  const run = useCallback(async (quiet = false) => {
    const mine = ++latest.current;
    const current = () => mine === latest.current;
    if (!quiet) setLoading(true);
    try {
      const d = await fn();
      if (!current()) return;
      loaded.current = true;
      setData(d);
      setError(null);
    } catch (e) {
      if (!current()) return;
      setError(e);
      if (loaded.current && !quiet) toast(errorText(e, locale)); // with nothing on screen, the screen itself says it
    } finally {
      if (current()) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  }, deps);
  useEffect(() => {
    void run();
  }, [run]);
  const first = useRef(true);
  const onFocus = opts.focus !== false;
  useFocusEffect(
    useCallback(() => {
      if (first.current) first.current = false;
      else if (onFocus) void run(true);
    }, [run, onFocus]),
  );
  const reload = useCallback(() => run(true), [run]);
  const retry = useCallback(() => run(), [run]);
  const refresh = useCallback(async () => {
    setRefreshing(true);
    await run(true);
    setRefreshing(false);
  }, [run]);
  return { data, error, loading, refreshing, reload, retry, refresh, setData };
}

/** A list that loads page after page as it is scrolled. */
export function usePages<T extends { _id: string }>(load: (page: number) => Promise<{ items: T[]; page: number; pages: number; total: number } & Record<string, any>>, deps: unknown[]) {
  const first = useLoad(() => load(1), deps, { focus: false });
  const [more, setMore] = useState<{ of: unknown; items: T[]; page: number }>({ of: null, items: [], page: 1 });
  const [loadingMore, setLoadingMore] = useState(false);
  const busy = useRef(false);
  // Pages loaded for other filters, or before a refresh, do not belong to this list.
  const mine = more.of === first.data ? more : { of: first.data, items: [] as T[], page: 1 };
  const seen = new Set((first.data?.items ?? []).map((x) => x._id));
  const items = [...(first.data?.items ?? []), ...mine.items.filter((x) => !seen.has(x._id) && seen.add(x._id))];
  const hasMore = !!first.data && mine.page < first.data.pages;
  const loadMore = async () => {
    if (busy.current || !hasMore || first.loading) return;
    busy.current = true;
    setLoadingMore(true);
    try {
      const next = await load(mine.page + 1);
      setMore({ of: first.data, items: [...mine.items, ...next.items], page: mine.page + 1 });
    } catch {
      /* scrolling again retries */
    } finally {
      busy.current = false;
      setLoadingMore(false);
    }
  };
  return { ...first, items, total: first.data?.total ?? 0, loadMore, loadingMore, hasMore };
}

/** Runs something the person asked for, with a busy flag and the error to show. A second tap while busy does nothing. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<any>(null);
  const running = useRef(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(e);
      return undefined;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  const reset = useCallback(() => setError(null), []);
  return { busy, error, run, reset };
}

/** For one-tap actions with no form to show an error in. */
export function useAttempt() {
  const locale = useLocale();
  return useCallback((fn: () => Promise<unknown>) => void fn().catch((e) => toast(errorText(e, locale))), [locale]);
}

/* Saving a form while a photo is still uploading would send it without the photo, so save buttons wait. */
let uploads = 0;
const listeners = new Set<() => void>();
export const countUpload = (by: 1 | -1) => {
  uploads += by;
  listeners.forEach((l) => l());
};
export const useUploading = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => uploads > 0,
  );

/** The newest value, for work that finishes later than it started. */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}

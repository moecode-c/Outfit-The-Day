import { joinBags, type BagItem } from '@otd/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api, ApiError, del, post, put, setSignedOutHandler } from './api';
import { useLatest } from './hooks';
import { load, save } from './storage';

/* ───────── Session ───────── */
export type Me = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'CUSTOMER' | 'SELLER' | 'ADMIN';
  adminPerms: string[];
  locale: string;
  emailVerifiedAt?: string;
  seller?: { status: string; slug: string; storeName: any; statusReason?: string } | null;
};
type AuthCtx = { me: Me | null; loading: boolean; reload: () => Promise<Me | null>; logout: (before?: () => void) => Promise<void>; forget: () => void };
const AuthContext = createContext<AuthCtx>({ me: null, loading: true, reload: async () => null, logout: async () => {}, forget: () => {} });

/* ───────── Bag ───────── */
/** The most of one size per order (the API refuses more, and would refuse to price the whole bag). */
export const MAX_QTY = 20;
type BagCtx = {
  items: BagItem[];
  ready: boolean;
  count: number;
  coupon: string | undefined;
  setCoupon: (c: string | undefined) => void;
  add: (i: BagItem) => void;
  setQty: (variant: string, qty: number) => void;
  remove: (variant: string) => void;
  clear: () => void;
};
const BagContext = createContext<BagCtx>(null as unknown as BagCtx);

/* ───────── Wishlist ───────── */
type WishCtx = { ids: Set<string>; ready: boolean; toggle: (id: string) => Promise<boolean> };
const WishContext = createContext<WishCtx>({ ids: new Set(), ready: false, toggle: async () => false });

const BAG = 'otd-bag';
const SAVED_FOR = 'otd-bag-saved'; // the account whose saved bag is the same as the one on this phone
const ME = 'otd-me';
const clamp = (n: number) => Math.max(1, Math.min(MAX_QTY, n));

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<BagItem[]>([]);
  const [bagReady, setBagReady] = useState(false);
  const [coupon, setCoupon] = useState<string>();
  const [wish, setWish] = useState<Set<string>>(new Set());
  const [wishReady, setWishReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const syncedFor = useRef<string | null>(null); // the account whose saved bag has been read
  const savedFor = useRef<string | null>(null); // see SAVED_FOR
  const received = useRef<BagItem[] | null>(null); // a bag that was loaded, not changed by the shopper
  const now = useLatest(items);
  const meId = me?.id;

  /** Signed out: what belonged to the account leaves the phone. */
  const forget = useCallback(() => {
    syncedFor.current = null;
    setMe(null);
    void save(ME, null);
    setItems([]);
    setCoupon(undefined);
    setWish(new Set());
    setWishReady(false);
  }, []);

  const reload = useCallback(async () => {
    try {
      const m = await api<Me>('/auth/me');
      setMe(m);
      void save(ME, m);
      return m;
    } catch (e) {
      // Offline or a server restart is not a sign-out: keep showing the account we know.
      if (e instanceof ApiError && e.status === 401) {
        setMe(null);
        void save(ME, null);
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSignedOutHandler(forget);
    void (async () => {
      const [bag, known, saved] = await Promise.all([load<BagItem[]>(BAG, []), load<Me | null>(ME, null), load<string | null>(SAVED_FOR, null)]);
      savedFor.current = saved;
      received.current = Array.isArray(bag) ? bag.filter((x) => x?.product && x.variant && x.qty > 0) : [];
      setItems(received.current);
      setBagReady(true);
      if (!known) return setLoading(false); // never signed in on this phone: nothing to ask the server
      setMe(known);
      await reload();
    })();
    return () => setSignedOutHandler(() => {});
  }, [forget, reload]);

  // Coming back after a while: the account may have changed (store approved, email verified, blocked).
  useEffect(() => {
    let left = Date.now();
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') left = Date.now();
      else if (meId && Date.now() - left > 60_000) void reload();
    });
    return () => sub.remove();
  }, [meId, reload]);

  useEffect(() => {
    if (!meId || !bagReady || syncedFor.current === meId) return;
    let live = true;
    let again: ReturnType<typeof setTimeout> | undefined;
    void (async () => {
      try {
        const server = await api<BagItem[]>('/account/cart');
        if (!live) return;
        syncedFor.current = meId; // only now may the phone's bag replace the saved one
        const saved = savedFor.current === meId;
        const next = joinBags(server, now.current, saved);
        if (saved) received.current = next;
        setItems(next);
      } catch {
        if (live) again = setTimeout(() => setAttempt((n) => n + 1), 10_000);
      }
      try {
        const ids = await api<string[]>('/account/wishlist/ids');
        if (!live) return;
        setWish(new Set(ids));
        setWishReady(true);
      } catch {}
    })();
    return () => {
      live = false;
      clearTimeout(again);
    };
  }, [meId, bagReady, attempt, now]);

  useEffect(() => {
    if (!bagReady) return;
    void save(BAG, items);
    if (items === received.current) return;
    const mark = (id: string | null) => {
      savedFor.current = id;
      void save(SAVED_FOR, id);
    };
    mark(null);
    if (!meId || syncedFor.current !== meId) return;
    const t = setTimeout(() => void put('/account/cart', { items }).then(() => now.current === items && mark(meId)).catch(() => {}), 600);
    return () => clearTimeout(t);
  }, [items, meId, bagReady, now]);

  const bag = useMemo<BagCtx>(
    () => ({
      items,
      ready: bagReady,
      count: items.reduce((s, i) => s + i.qty, 0),
      coupon,
      setCoupon,
      add: (i) =>
        setItems((cur) =>
          cur.some((x) => x.variant === i.variant)
            ? cur.map((x) => (x.variant === i.variant ? { ...x, qty: clamp(x.qty + i.qty) } : x))
            : [...cur, { ...i, qty: clamp(i.qty) }],
        ),
      setQty: (variant, qty) => setItems((cur) => cur.map((x) => (x.variant === variant ? { ...x, qty: clamp(qty) } : x))),
      remove: (variant) => setItems((cur) => cur.filter((x) => x.variant !== variant)),
      clear: () => {
        setItems([]);
        setCoupon(undefined);
      },
    }),
    [items, bagReady, coupon],
  );

  const wishCtx = useMemo<WishCtx>(
    () => ({
      ids: wish,
      ready: wishReady,
      toggle: async (id) => {
        if (!meId) return false;
        const had = wish.has(id);
        const mark = (on: boolean) =>
          setWish((s) => {
            const n = new Set(s);
            if (on) n.add(id);
            else n.delete(id);
            return n;
          });
        mark(!had);
        try {
          await (had ? del(`/account/wishlist/${id}`) : post(`/account/wishlist/${id}`));
        } catch (e) {
          mark(had);
          throw e;
        }
        return true;
      },
    }),
    [wish, wishReady, meId],
  );

  const logout = useCallback(async (before?: () => void) => {
    await post('/auth/logout').catch(() => {});
    before?.(); // the server may have taken a while
    forget();
  }, [forget]);

  const auth = useMemo(() => ({ me, loading, reload, logout, forget }), [me, loading, reload, logout, forget]);
  return (
    <AuthContext.Provider value={auth}>
      <BagContext.Provider value={bag}>
        <WishContext.Provider value={wishCtx}>{children}</WishContext.Provider>
      </BagContext.Provider>
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
export const useBag = () => useContext(BagContext);
export const useWish = () => useContext(WishContext);

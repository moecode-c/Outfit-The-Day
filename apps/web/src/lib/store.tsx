'use client';
import { joinBags, type BagItem } from '@otd/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, del, post, put, rememberSession } from './api';

/* ───────── Auth ───────── */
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

type AuthCtx = { me: Me | null; loading: boolean; reload: () => Promise<Me | null>; logout: () => Promise<void> };
const AuthContext = createContext<AuthCtx>({ me: null, loading: true, reload: async () => null, logout: async () => {} });

/* ───────── Bag ───────── */
export type { BagItem };
/** The most of one size per order (the API refuses more, and would refuse to price the whole bag). */
export const MAX_QTY = 20;
type BagCtx = {
  items: BagItem[];
  count: number;
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (i: BagItem) => void;
  setQty: (variant: string, qty: number) => void;
  remove: (variant: string) => void;
  clear: () => void;
};
const BagContext = createContext<BagCtx>(null as any);

/* ───────── Wishlist ───────── */
/** `ready`: the saved list has arrived (an empty `ids` before that means nothing). `toggle` throws when it could not be saved. */
type WishCtx = { ids: Set<string>; ready: boolean; toggle: (id: string) => Promise<boolean> };
const WishContext = createContext<WishCtx>({ ids: new Set(), ready: false, toggle: async () => false });

const BAG_KEY = 'otd-bag';
const SAVED_KEY = 'otd-bag-saved'; // the account whose saved bag is the same as the one in this browser
const savedFor = (id?: string | null) => {
  try {
    if (id === undefined) return localStorage.getItem(SAVED_KEY);
    if (id) localStorage.setItem(SAVED_KEY, id);
    else localStorage.removeItem(SAVED_KEY);
  } catch {}
  return null;
};
const readBag = (): BagItem[] => {
  try {
    const saved = JSON.parse(localStorage.getItem(BAG_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter((x) => x?.product && x.variant && x.qty > 0) : [];
  } catch {
    return [];
  }
};

export function Providers({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<BagItem[]>([]);
  const [bagLoaded, setBagLoaded] = useState(false); // until then `items` is not this browser's bag yet
  const [open, setOpen] = useState(false);
  const [wish, setWish] = useState<Set<string>>(new Set());
  const [wishReady, setWishReady] = useState(false);
  const syncing = useRef(false); // merge with the server bag started
  const synced = useRef(false); // ...and finished: only then is the bag saved back
  const received = useRef<BagItem[] | null>(null); // a bag that was loaded, not changed by the shopper here
  const now = useRef(items);
  const [attempt, setAttempt] = useState(0);
  const receive = useCallback((bag: BagItem[]) => {
    received.current = bag;
    setItems(bag);
  }, []);

  const reload = useCallback(async () => {
    try {
      const m = await api<Me>('/auth/me');
      setMe(m);
      rememberSession(true);
      return m;
    } catch {
      setMe(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    receive(readBag());
    setBagLoaded(true);
    void reload();
  }, [reload, receive]);

  // Products are often opened in several tabs: every tab follows the same bag instead of overwriting the others'.
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key === BAG_KEY) receive(readBag()); // the tab that changed it saves it
    };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, [receive]);

  useEffect(() => {
    now.current = items;
  }, [items]);

  // On login: merge the guest bag with the saved server bag, load wishlist.
  useEffect(() => {
    if (!me) {
      syncing.current = false;
      synced.current = false;
      setWish(new Set());
      setWishReady(false);
      return;
    }
    if (syncing.current) return;
    syncing.current = true;
    (async () => {
      try {
        const server = await api<BagItem[]>('/account/cart');
        // Saving before this would overwrite the saved server bag with the guest bag.
        synced.current = true;
        if (savedFor() === me.id) receive(server);
        else setItems(joinBags(server, now.current, false));
      } catch {
        setTimeout(() => {
          if (synced.current) return;
          syncing.current = false;
          setAttempt((n) => n + 1);
        }, 10_000);
      }
      try {
        setWish(new Set(await api<string[]>('/account/wishlist/ids')));
        setWishReady(true);
      } catch {}
    })();
  }, [me, attempt, receive]);

  // Persist bag locally and (debounced) on the server for logged-in users.
  useEffect(() => {
    if (!bagLoaded) return;
    try {
      localStorage.setItem(BAG_KEY, JSON.stringify(items));
    } catch {}
    if (items === received.current) return;
    savedFor(null);
    if (!me || !synced.current) return;
    const t = setTimeout(() => put('/account/cart', { items }).then(() => now.current === items && savedFor(me.id)).catch(() => {}), 600);
    return () => clearTimeout(t);
  }, [items, me, bagLoaded]);

  const bag = useMemo<BagCtx>(
    () => ({
      items,
      count: items.reduce((s, i) => s + i.qty, 0),
      open,
      setOpen,
      add: (i) =>
        setItems((cur) => {
          const ex = cur.find((x) => x.variant === i.variant);
          if (ex) return cur.map((x) => (x.variant === i.variant ? { ...x, qty: Math.min(MAX_QTY, x.qty + i.qty) } : x));
          return [...cur, { ...i, qty: Math.min(MAX_QTY, i.qty) }];
        }),
      setQty: (variant, qty) => setItems((cur) => cur.map((x) => (x.variant === variant ? { ...x, qty: Math.max(1, Math.min(MAX_QTY, qty)) } : x))),
      remove: (variant) => setItems((cur) => cur.filter((x) => x.variant !== variant)),
      clear: () => setItems([]),
    }),
    [items, open],
  );

  const wishCtx = useMemo<WishCtx>(
    () => ({
      ids: wish,
      ready: wishReady,
      toggle: async (id) => {
        if (!me) return false;
        const has = wish.has(id);
        const mark = (on: boolean) =>
          setWish((s) => {
            const n = new Set(s);
            if (on) n.add(id);
            else n.delete(id);
            return n;
          });
        mark(!has);
        try {
          if (has) await del(`/account/wishlist/${id}`);
          else await post(`/account/wishlist/${id}`);
        } catch (e) {
          mark(has); // show what is really saved
          throw e;
        }
        return true;
      },
    }),
    [wish, wishReady, me],
  );

  const logout = useCallback(async () => {
    await post('/auth/logout').catch(() => {});
    rememberSession(false);
    setMe(null);
    setItems([]);
  }, []);

  return (
    <AuthContext.Provider value={{ me, loading, reload, logout }}>
      <BagContext.Provider value={bag}>
        <WishContext.Provider value={wishCtx}>{children}</WishContext.Provider>
      </BagContext.Provider>
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
export const useBag = () => useContext(BagContext);
export const useWish = () => useContext(WishContext);

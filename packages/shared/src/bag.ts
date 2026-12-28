export type BagItem = { product: string; variant: string; qty: number };

/**
 * The bag to show after signing in or opening the shop again, from the one saved on the account and the one here.
 * A bag that was already saved to this account and not touched since gives way to the account's: what was bought or
 * removed on another device must not come back. Anything else (filled as a guest, or changed while offline) is
 * joined with it, and the larger quantity wins.
 */
export function joinBags(server: BagItem[], local: BagItem[], alreadySaved: boolean): BagItem[] {
  if (alreadySaved) return server;
  const merged = server.map((x) => ({ ...x }));
  for (const l of local) {
    const s = merged.find((x) => x.variant === l.variant);
    if (s) s.qty = Math.max(s.qty, l.qty);
    else merged.push(l);
  }
  return merged;
}

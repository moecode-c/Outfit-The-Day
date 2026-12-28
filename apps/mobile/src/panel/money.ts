/** Prices are kept in piasters and typed in pounds. */
export const egpInput = (v: number | null | undefined) => (v == null ? '' : String(v / 100));
export const fromEgp = (s: string) => (s === '' || !Number.isFinite(Number(s)) ? null : Math.round(Number(s) * 100));

import { BadRequestException, PipeTransform } from '@nestjs/common';
import { z, ZodTypeAny } from 'zod';

/** Validate a body/query with zod. */
export class Zod<T extends ZodTypeAny> implements PipeTransform {
  constructor(private readonly schema: T) {}
  transform(value: unknown): z.infer<T> {
    const r = this.schema.safeParse(value);
    if (!r.success) {
      throw new BadRequestException({
        message: 'Validation failed',
        errors: r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return r.data;
  }
}

/** Photo or logo: one of our uploads, an asset of the web app, or an https link. */
export const zImage = z.string().max(1000).regex(/^(\/(uploads|logos)\/[\w./-]+|https:\/\/[^\s"'<>]+)$/, 'Invalid image');
export const zI18n = z.object({ en: z.string().max(5000).default(''), ar: z.string().max(5000).default('') });
/** A name shown to shoppers: at least one language must have real text. */
export const zName = zI18n.refine((v) => Boolean(v.en.trim() || v.ar.trim()), 'A name is required');
/** The text in `locale`, falling back to the other language. */
export const inLocale = (v: { en?: string; ar?: string } | null | undefined, locale: 'en' | 'ar'): string => (locale === 'ar' ? v?.ar || v?.en : v?.en || v?.ar) || '';
export const zId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
/** Egyptian mobile: 010/011/012/015 + 8 digits, optional +20 / 0020. */
export const zEgPhone = z
  .string()
  .transform((s) => s.replace(/[\s-]/g, '').replace(/^(\+20|0020)/, '0'))
  .refine((s) => /^01[0125]\d{8}$/.test(s), 'Invalid Egyptian mobile number');

/** Arabic + Latin normalization used for search. */
export function normalizeSearch(s: string): string {
  return (s || '')
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '') // diacritics + tatweel
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function slugify(s: string): string {
  const base = (s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9؀-ۿ]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return base || 'item';
}

export const randomCode = (n = 6) =>
  Array.from({ length: n }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

export function paginate(q: { page?: any; limit?: any }, max = 60) {
  const page = Math.max(1, parseInt(q.page) || 1);
  const limit = Math.min(max, Math.max(1, parseInt(q.limit) || 24));
  return { page, limit, skip: (page - 1) * limit };
}

export const egp = (piasters: number) => `EGP ${(piasters / 100).toLocaleString('en-EG', { maximumFractionDigits: 2 })}`;
/** A calendar day in Egypt, written out for an email in the reader's language. */
export const longDay = (d: Date, locale: 'en' | 'ar') =>
  new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Cairo' }).format(d);
export const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 86_400_000);
/** Calendar day in Egypt (YYYY-MM-DD), whatever time zone the server runs in. */
export const cairoDay = (d: Date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
/** The moment a YYYY-MM-DD day starts in Egypt (UTC+2, or UTC+3 in summer). */
export function cairoDayStart(day: string): Date {
  const utc = new Date(`${day}T00:00:00Z`);
  // Midnight does not exist on the day summer time starts; the first existing moment is then 01:00.
  return [3, 2].map((h) => addHours(utc, -h)).find((d) => cairoDay(d) === day) ?? addHours(utc, -2);
}
export const addHours = (d: Date, h: number) => new Date(d.getTime() + h * 3_600_000);

'use client';
import { useLocale } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/routing';

export function LocaleSwitch() {
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const other = locale === 'en' ? 'ar' : 'en';
  return (
    <Link
      href={pathname}
      locale={other}
      className="label transition-opacity hover:opacity-60"
      onClick={(e) => {
        // Keep the search words, filters or sign-in link. Read on click: useSearchParams would stop pages from being prerendered.
        if (!window.location.search || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        router.replace(pathname + window.location.search, { locale: other });
      }}
    >
      {other === 'ar' ? 'العربية' : 'English'}
    </Link>
  );
}

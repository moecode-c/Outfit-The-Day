import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';

export default async function NotFound() {
  const t = await getTranslations('errorPage');
  return (
    <div className="grid min-h-[60vh] place-items-center px-4 py-24 text-center">
      <div>
        <p className="label text-muted">404</p>
        <h1 className="mt-4 font-display text-5xl md:text-7xl">{t('notFoundTitle')}</h1>
        <p className="mx-auto mt-6 max-w-md text-muted">{t('notFoundText')}</p>
        <Link href="/" className="label mt-10 inline-block bg-ink px-8 py-4 text-canvas transition-opacity hover:opacity-85">{t('home')}</Link>
      </div>
    </div>
  );
}

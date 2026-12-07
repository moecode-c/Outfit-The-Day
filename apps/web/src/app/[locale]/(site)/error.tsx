'use client';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';
import { Button } from '@/components/ui';
import { Link } from '@/i18n/routing';

/** A page crashed: the header and footer stay, and the shopper can try again. */
export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('errorPage');
  useEffect(() => console.error(error), [error]);
  return (
    <div className="grid min-h-[60vh] place-items-center px-4 py-24 text-center">
      <div>
        <h1 className="font-display text-5xl md:text-7xl">{t('title')}</h1>
        <p className="mx-auto mt-6 max-w-md text-muted">{t('text')}</p>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-6">
          <Button size="lg" onClick={reset}>{t('retry')}</Button>
          <Link href="/" className="label underline underline-offset-8">{t('home')}</Link>
        </div>
      </div>
    </div>
  );
}

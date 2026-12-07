import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Listing } from '@/components/shop/Listing';
import { tx } from '@/lib/format';
import { alternates } from '@/lib/seo';
import { sapi } from '@/lib/server';

/** Next passes a non-Latin slug still encoded ("%D9%81…"); categories are matched by their real one. */
const decode = (slug: string) => {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
};
const DEPARTMENTS = ['WOMEN', 'MEN', 'KIDS', 'UNISEX'] as const;

type P = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: P }): Promise<Metadata> {
  const { slug: raw, locale } = await params;
  const slug = decode(raw);
  const cats = (await sapi<any[]>('/categories', { revalidate: 300 })) ?? [];
  const c = cats.find((x) => x.slug === slug);
  return c ? { title: tx(c.name, locale), alternates: alternates(locale, `/c/${slug}`) } : {};
}

export default async function CategoryPage({ params, searchParams }: { params: P; searchParams: Promise<Record<string, any>> }) {
  const { locale, slug: raw } = await params;
  const slug = decode(raw);
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations('shop');
  const cats = (await sapi<any[]>('/categories', { revalidate: 300, required: true })) ?? [];
  const cat = cats.find((c) => c.slug === slug);
  if (!cat) notFound();
  const children = cats.filter((c) => c.parent === cat._id);
  const dep = typeof sp.department === 'string' ? DEPARTMENTS.find((d) => d === sp.department.toUpperCase()) : undefined;
  return (
    <Listing
      title={tx(cat.name, locale)}
      kicker={dep && t(`department.${dep}`)}
      query={{ category: sp.category || slug }}
      sp={sp}
      categories={children.length ? children : undefined}
    />
  );
}

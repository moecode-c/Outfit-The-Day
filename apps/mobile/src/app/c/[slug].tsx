import { tx } from '@otd/shared';
import { useLocalSearchParams } from 'expo-router';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLocale, useTranslations } from '@/lib/i18n';
import type { Cat } from '@/shop/data';
import { Listing } from '@/shop/listing';
import { SearchButton } from '@/shop/search-button';
import { Screen } from '@/ui';
import { NotFound } from '../+not-found';
import { listingParams } from '../search';

export default function Category() {
  const sp = useLocalSearchParams<{ slug: string }>();
  const t = useTranslations('shop');
  const locale = useLocale();
  const q = useLoad<Cat[]>(() => api('/categories'), [], { focus: false });
  if (!q.data) return <Screen load={q} />;
  const cat = q.data.find((c) => c.slug === sp.slug);
  if (!cat) return <NotFound />;
  const children = q.data.filter((c) => c.parent === cat._id);
  const p = listingParams(sp);
  const dep = p.department?.toUpperCase();
  return (
    <Listing
      title={tx(cat.name, locale)}
      kicker={dep && ['WOMEN', 'MEN', 'KIDS', 'UNISEX'].includes(dep) ? t(`department.${dep}`) : undefined}
      // A chip narrows to a sub-category; without one the page is the whole category.
      load={(query) => api(`/products${/[?&]category=/.test(query) ? query : `${query}&category=${encodeURIComponent(cat.slug)}`}`)}
      initial={p}
      chips={children.length ? children : undefined}
      right={<SearchButton />}
    />
  );
}

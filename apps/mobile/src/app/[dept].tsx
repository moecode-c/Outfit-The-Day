import { useLocalSearchParams } from 'expo-router';
import { useTranslations } from '@/lib/i18n';
import { useCategories } from '@/shop/data';
import { Listing } from '@/shop/listing';
import { SearchButton } from '@/shop/search-button';
import { NotFound } from './+not-found';
import { listingParams } from './search';

const DEPTS: Record<string, string> = { women: 'WOMEN', men: 'MEN', kids: 'KIDS' };

export default function Department() {
  const sp = useLocalSearchParams<{ dept: string }>();
  const t = useTranslations('nav');
  const dept = DEPTS[sp.dept];
  const cats = useCategories();
  if (!dept) return <NotFound />;
  // The first level only: a chip for every sub-category would be a very long strip.
  return <Listing title={t(sp.dept)} kicker="OTD" fixed={{ department: sp.dept }} initial={listingParams(sp)} chips={cats.filter((c) => !c.parent && c.departments.includes(dept))} right={<SearchButton />} />;
}

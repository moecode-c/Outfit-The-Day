import { tx } from '@otd/shared';
import { useLocalSearchParams } from 'expo-router';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useLocale } from '@/lib/i18n';
import { Html } from '@/shop/html';
import { Screen } from '@/ui';

export default function InfoPage() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const locale = useLocale();
  const q = useLoad<any>(() => api(`/pages/${encodeURIComponent(slug)}`), [slug], { focus: false });
  return <Screen load={q} large={tx(q.data?.title, locale) || undefined}>{q.data && <Html html={tx(q.data.body, locale)} />}</Screen>;
}

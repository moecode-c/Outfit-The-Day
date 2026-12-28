import { firstImage, money, tx } from '@otd/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, qs } from '@/lib/api';
import { isArabic, serif } from '@/lib/fonts';
import { useLocale, useTranslations } from '@/lib/i18n';
import { load, save } from '@/lib/storage';
import { GUTTER, useColors } from '@/lib/theme';
import { useCategories } from '@/shop/data';
import type { Params } from '@/shop/filters';
import { Listing } from '@/shop/listing';
import { hair, Icon, IconButton, Img, Label, T, Tap, TextLink, useBack } from '@/ui';

const KEYS = ['q', 'category', 'seller', 'minPrice', 'maxPrice', 'rating', 'onSale', 'inStock', 'size', 'color', 'sort', 'department'];
/** What the website's address may carry, as filters. */
export const listingParams = (sp: Record<string, unknown>): Params => Object.fromEntries(KEYS.flatMap((k) => (typeof sp[k] === 'string' && sp[k] ? [[k, sp[k] as string]] : [])));

export default function Search() {
  const sp = useLocalSearchParams();
  const params = listingParams(sp);
  return Object.keys(params).length ? <Results key={JSON.stringify(params)} params={params} /> : <Entry />;
}

function Results({ params }: { params: Params }) {
  const t = useTranslations('shop');
  const tn = useTranslations('nav');
  const router = useRouter();
  const cats = useCategories().filter((c) => !c.parent);
  const title = params.q ? t('searchFor', { q: params.q }) : params.onSale ? tn('sale') : params.sort === 'newest' ? tn('new') : t('searchTitle');
  return <Listing title={title} initial={params} chips={cats} right={<IconButton name="search" label={tn('search')} onPress={() => router.push('/search')} />} />;
}

const IDEAS = ['Dress', 'فستان', 'Linen', 'Sneakers', 'Abaya'];

function Entry() {
  const t = useTranslations();
  const locale = useLocale();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const back = useBack();
  const [q, setQ] = useState('');
  const [recent, setRecent] = useState<string[]>([]);
  const [hits, setHits] = useState<any[] | null>(null);
  const input = useRef<any>(null);
  useEffect(() => {
    void load<string[]>('otd-searches', []).then(setRecent);
    const timer = setTimeout(() => input.current?.focus(), 250); // after the page has settled, or Android drops the keyboard
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return setHits(null);
    let live = true;
    const timer = setTimeout(() => {
      api(`/products${qs({ q: term, limit: 6, facets: 'false' })}`)
        .then((d) => live && setHits(d.items))
        .catch(() => live && setHits(null));
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q]);
  const go = (term: string) => {
    const x = term.trim();
    if (!x) return;
    const next = [x, ...recent.filter((r) => r !== x)].slice(0, 6);
    setRecent(next);
    void save('otd-searches', next);
    router.push(`/search?q=${encodeURIComponent(x)}`);
  };
  return (
    <View style={{ flex: 1, backgroundColor: c.canvas, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingStart: 8, paddingEnd: GUTTER, borderBottomWidth: 1, borderColor: c.ink, minHeight: 70 }}>
        <IconButton name="back" label={t('common.back')} onPress={back} testID="back" />
        <TextInput
          ref={input}
          testID="search-input"
          value={q}
          onChangeText={setQ}
          onSubmitEditing={() => go(q)}
          returnKeyType="search"
          autoCorrect={false}
          placeholder={t('nav.search')}
          accessibilityLabel={t('nav.searchPlaceholder')}
          placeholderTextColor={c.subtle}
          selectionColor={c.ink}
          cursorColor={c.ink}
          maxFontSizeMultiplier={1.15}
          style={{ flex: 1, fontSize: 27, color: c.ink, fontFamily: serif(q ? isArabic(q) : locale === 'ar'), textAlign: Platform.OS === 'android' && locale === 'ar' ? 'right' : 'left', paddingVertical: 10 }}
        />
        {!!q && <IconButton name="close" size={18} label={t('shop.clear')} onPress={() => setQ('')} />}
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: GUTTER, gap: 34, paddingBottom: insets.bottom + 40 }}>
        {hits ? (
          <View>
            {hits.map((p) => (
              <Tap key={p._id} onPress={() => router.push(`/p/${p.slug}`)} style={{ flexDirection: 'row', gap: 16, alignItems: 'center', paddingVertical: 10, borderBottomWidth: hair, borderColor: c.line }}>
                <Img src={firstImage(p)} w={52} ratio={3 / 4} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T numberOfLines={1}>{tx(p.title, locale)}</T>
                  <T size={13} tone="muted" numberOfLines={1}>{tx(p.seller?.storeName, locale)}</T>
                </View>
                <T size={13.5}>{money(p.effectivePrice, locale)}</T>
              </Tap>
            ))}
            <Tap onPress={() => go(q)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 }}>
              <Label>{hits.length ? t('common.viewAll') : t('shop.noResults')}</Label>
              {hits.length > 0 && <Icon name="arrow" size={18} />}
            </Tap>
          </View>
        ) : (
          <>
            {recent.length > 0 && (
              <View style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 16, rowGap: 8, marginBottom: 6 }}>
                  <Label tone="muted">{t('app.recent')}</Label>
                  <TextLink tone="muted" onPress={() => { setRecent([]); void save('otd-searches', []); }}>{t('shop.clear')}</TextLink>
                </View>
                {recent.map((r) => <Tap key={r} onPress={() => go(r)} style={{ minHeight: 40, justifyContent: 'center' }}><T size={17}>{r}</T></Tap>)}
              </View>
            )}
            <View style={{ gap: 14 }}>
              <Label tone="muted">{t('app.popular')}</Label>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {IDEAS.map((r) => <Tap key={r} onPress={() => go(r)} style={{ borderWidth: 1, borderColor: c.line, paddingHorizontal: 16, minHeight: 42, justifyContent: 'center' }}><T size={14}>{r}</T></Tap>)}
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

import { date, money, tx } from '@otd/shared';
import { View } from 'react-native';
import { useLocale, useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { Sum } from '@/shop/bag';
import { Display, hair, Label, T } from '@/ui';

/** Commission invoice, for the seller hub and the admin panel. */
export function InvoiceView({ data }: { data: { invoice: any; entries: any[]; seller: any } }) {
  const t = useTranslations('seller');
  const ta = useTranslations('app');
  const locale = useLocale();
  const c = useColors();
  const { invoice: i, entries, seller } = data;
  return (
    <View style={{ borderWidth: 1, borderColor: c.line, padding: 20, gap: 20, marginTop: 10 }}>
      <View style={{ borderBottomWidth: 1, borderColor: c.ink, paddingBottom: 18, gap: 14 }}>
        <View><Display size={36}>OTD</Display><Label size={9.5} tone="muted">{t('invoice')} · {t('commissionTotal')}</Label></View>
        <View style={{ gap: 2 }}><Label>{i.number}</Label><T size={13.5} tone="muted">{date(i.periodStart, locale)} – {date(i.periodEnd, locale)}</T><T size={13.5}>{t('due')}: {date(i.dueAt, locale)}</T></View>
      </View>
      <View style={{ gap: 3 }}>
        <Label size={9.5} tone="muted">{ta('invoiceFor')}</Label>
        <T weight={600}>{tx(seller.storeName, locale)}</T>
        <T size={13.5} tone="muted">{[seller.ownerName, seller.email, seller.phone].filter(Boolean).join(' · ')}</T>
      </View>
      <View>
        {entries.map((e) => <Entry key={e._id} e={e} />)}
        {!entries.length && <View style={{ height: hair, backgroundColor: c.line }} />}
      </View>
      <View style={{ gap: 9 }}>
        <Sum k={t('openingBalance')} v={signed(i.openingBalance, locale)} />
        <Sum k={t('period')} v={signed(i.periodTotal, locale)} />
        <Sum k={t('paid')} v={money(i.paid, locale)} />
        <View style={{ borderTopWidth: 2, borderColor: c.ink, paddingTop: 13 }}><Sum strong k={t('amountDue')} v={money(Math.max(0, i.amountDue - i.paid), locale)} /></View>
      </View>
    </View>
  );
}

export const signed = (n: number, locale: string) => `${n < 0 ? '−' : ''}${money(Math.abs(n), locale)}`;

/** One line of a commission statement. */
export function Entry({ e }: { e: any }) {
  const t = useTranslations('seller');
  const locale = useLocale();
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 14, paddingVertical: 12, borderBottomWidth: hair, borderColor: c.line }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T size={14}>{t(`entry.${e.type}`)}{e.note ? ` — ${e.note}` : ''}</T>
        <T size={12.5} tone="muted">{[date(e.createdAt, locale), e.subOrder?.number].filter(Boolean).join(' · ')}</T>
      </View>
      <T size={14} tone={e.amount < 0 ? 'muted' : 'ink'}>{signed(e.amount, locale)}</T>
    </View>
  );
}

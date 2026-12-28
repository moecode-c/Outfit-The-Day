import { View } from 'react-native';
import { useTranslations } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { Badge, Label } from '@/ui';

const SOLID = new Set(['DELIVERED', 'LIVE', 'APPROVED', 'PAID', 'CONFIRMED', 'REFUNDED', 'COLLECTED']);
const DANGER = new Set(['CANCELLED', 'REJECTED', 'OVERDUE', 'SUSPENDED']);
const MUTED = new Set(['DRAFT', 'HIDDEN', 'RETURNED', 'CREDIT']);
const tone = (s: string) => (SOLID.has(s) ? 'solid' : DANGER.has(s) ? 'danger' : MUTED.has(s) ? 'muted' : 'default');

function Status({ ns, s }: { ns: string; s: string }) {
  const t = useTranslations(ns);
  return <Badge tone={tone(s)}>{t.has(s) ? t(s) : s.replace(/_/g, ' ')}</Badge>;
}
export const OrderStatus = ({ s }: { s: string }) => <Status ns="orders.status" s={s} />;
export const PayStatus = ({ s }: { s: string }) => <Status ns="orders.pay" s={s} />;
export const ReturnStatus = ({ s }: { s: string }) => <Status ns="returns.status" s={s} />;
export const ProductStatus = ({ s }: { s: string }) => <Status ns="seller.productStatus" s={s} />;
export const SellerStatus = ({ s }: { s: string }) => <Status ns="seller.sellerStatus" s={s} />;
export const InvoiceStatus = ({ s }: { s: string }) => <Status ns="seller.invoiceStatus" s={s} />;

/** Pending → Confirmed → Processing → Shipped → Delivered. */
export function Progress({ status }: { status: string }) {
  const t = useTranslations('orders.status');
  const c = useColors();
  const steps = ['PENDING', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'];
  if (status === 'CANCELLED') return null;
  const idx = status === 'AWAITING_PAYMENT' ? 0 : ['RETURN_REQUESTED', 'RETURNED'].includes(status) ? 4 : steps.indexOf(status);
  return (
    <View accessible accessibilityLabel={t(steps[Math.max(0, idx)])}>
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {steps.map((s, i) => <View key={s} style={{ flex: 1, height: 2, backgroundColor: i <= idx ? c.ink : c.line }} />)}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
        <Label size={9.5} tone={idx === 0 ? 'ink' : 'muted'}>{t(steps[0])}</Label>
        {idx > 0 && idx < 4 && <Label size={9.5}>{t(steps[idx])}</Label>}
        <Label size={9.5} tone={idx === 4 ? 'ink' : 'subtle'}>{t(steps[4])}</Label>
      </View>
    </View>
  );
}

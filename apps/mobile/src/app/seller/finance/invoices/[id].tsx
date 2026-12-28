import { useLocalSearchParams } from 'expo-router';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { InvoiceView } from '@/panel/invoice';
import { DownloadButton, Screen } from '@/ui';

export default function SellerInvoice() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('seller');
  const tc = useTranslations('common');
  const q = useLoad<any>(() => api(`/seller/finance/invoices/${id}`), [id]);
  return <Screen load={q} title={t('invoice')} fallback="/seller/finance" footer={q.data && <DownloadButton path={`/seller/finance/invoices/${id}/pdf`} name={q.data.invoice.number}>{tc('downloadPdf')}</DownloadButton>}>{q.data && <InvoiceView data={q.data} />}</Screen>;
}

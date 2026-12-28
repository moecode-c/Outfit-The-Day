import { useLocalSearchParams } from 'expo-router';
import { api } from '@/lib/api';
import { useLoad } from '@/lib/hooks';
import { useTranslations } from '@/lib/i18n';
import { gated } from '@/panel/gate';
import { InvoiceView } from '@/panel/invoice';
import { DownloadButton, Screen } from '@/ui';

function AdminInvoice() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = useTranslations('seller');
  const tc = useTranslations('common');
  const q = useLoad<any>(() => api(`/admin/finance/invoices/${id}`), [id]);
  return <Screen load={q} title={t('invoice')} fallback="/admin/finance" footer={q.data && <DownloadButton path={`/admin/finance/invoices/${id}/pdf`} name={q.data.invoice.number}>{tc('downloadPdf')}</DownloadButton>}>{q.data && <InvoiceView data={q.data} />}</Screen>;
}
export default gated(AdminInvoice);

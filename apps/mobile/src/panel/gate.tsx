import { useTranslations } from '@/lib/i18n';
import { Empty, Screen } from '@/ui';
import { useAllowed } from './admin';

/** Keeps an admin page from asking for data its admin may not see. */
export function gated(Page: React.ComponentType) {
  return function Gated() {
    const t = useTranslations('app');
    return useAllowed() ? <Page /> : <Screen title="OTD" fallback="/admin"><Empty icon="close">{t('noAccess')}</Empty></Screen>;
  };
}

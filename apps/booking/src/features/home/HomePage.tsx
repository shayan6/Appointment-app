import { AppLayout } from '../../components/AppLayout';
import { StatusMessage } from '../../components/StatusMessage';
import { useI18n } from '../../i18n/useI18n';

/** Shown at the bare domain, without a business's /b/:slug link. */
export function HomePage() {
  const { t } = useI18n();

  return (
    <AppLayout title={t('app.title')}>
      <StatusMessage title={t('home.title')} body={t('home.body')} />
    </AppLayout>
  );
}

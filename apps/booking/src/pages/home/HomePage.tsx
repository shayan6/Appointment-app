import { UiAppLayout } from '../../components/ui/UiAppLayout';
import { UiStatusMessage } from '../../components/ui/UiStatusMessage';
import { useI18n } from '../../i18n/useI18n';

/** Shown at the bare domain, without a business's /b/:slug link. */
export function HomePage() {
  const { t } = useI18n();

  return (
    <UiAppLayout title={t('app.title')}>
      <UiStatusMessage title={t('home.title')} body={t('home.body')} />
    </UiAppLayout>
  );
}

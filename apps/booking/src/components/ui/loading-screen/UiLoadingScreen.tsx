import { useI18n } from '../../../i18n/useI18n';

export function UiLoadingScreen() {
  const { t } = useI18n();

  return (
    <div role="status" className="flex flex-col items-center gap-3 py-16 text-neutral-500">
      <span className="size-8 animate-spin rounded-full border-4 border-neutral-200 border-t-teal-600" />
      <span>{t('common.loading')}</span>
    </div>
  );
}

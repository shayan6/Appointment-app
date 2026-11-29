import { useI18n } from '../../../i18n/useI18n';

export interface BookingStepHeaderProps {
  /** "Step 2 of 5" and a progress bar; leave out for a page outside the booking steps */
  current?: number;
  total?: number;
  title: string;
  hint?: string;
  /** Shows a Back button when given */
  onBack?: () => void;
}

/** "Step 1 of 5" with a progress bar (when given), the step's title, and an optional Back button. */
export function BookingStepHeader({ current, total, title, hint, onBack }: BookingStepHeaderProps) {
  const { t, direction } = useI18n();
  const hasProgress = current !== undefined && total !== undefined;

  return (
    <div className="mb-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-neutral-500">
          {hasProgress && t('steps.progress', { current, total })}
        </p>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="text-sm font-medium text-teal-700 hover:text-teal-900"
          >
            {direction === 'rtl' ? '→' : '←'} {t('common.back')}
          </button>
        )}
      </div>
      {hasProgress && (
        <div className="mt-2 flex gap-1" aria-hidden="true">
          {Array.from({ length: total }, (_, index) => (
            <span
              key={index}
              className={`h-1 flex-1 rounded-full ${index < current ? 'bg-teal-600' : 'bg-neutral-200'}`}
            />
          ))}
        </div>
      )}
      <h1 className="mt-4 text-xl font-semibold">{title}</h1>
      {hint && <p className="mt-1 text-neutral-600">{hint}</p>}
    </div>
  );
}

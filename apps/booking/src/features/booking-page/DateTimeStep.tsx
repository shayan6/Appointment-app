import type { PublicService } from '@appt/shared';
import { StepHeader } from '../../components/StepHeader';
import { useI18n } from '../../i18n/useI18n';
import { formatDuration, formatPrice } from '../../lib/format';
import { BOOKING_STEPS, STEP_TITLES, stepNumber } from './booking-steps';

export interface DateTimeStepProps {
  service: PublicService;
  onBack: () => void;
}

/** Step 2 of 5. Phase B2 replaces the placeholder with the date and time picker. */
export function DateTimeStep({ service, onBack }: DateTimeStepProps) {
  const { t, locale } = useI18n();

  return (
    <section>
      <StepHeader
        current={stepNumber('dateTime')}
        total={BOOKING_STEPS.length}
        title={t(STEP_TITLES.dateTime)}
        onBack={onBack}
      />
      <div className="rounded-xl border border-neutral-200 bg-white p-4">
        <p className="text-start font-medium">
          <bdi>{service.name}</bdi>
        </p>
        <p className="mt-1 text-sm text-neutral-600">
          {formatDuration(service.durationMinutes, t)} · {formatPrice(service.price, locale, t)}
        </p>
      </div>
      <p className="mt-6 text-center text-neutral-500">{t('dateTime.comingSoon')}</p>
    </section>
  );
}

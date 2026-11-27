import type { PublicService } from '@appt/shared';
import { StepHeader } from '../../components/StepHeader';
import { useI18n } from '../../i18n/useI18n';
import { BOOKING_STEPS, STEP_TITLES, stepNumber } from './booking-steps';
import { BookingSummary } from './BookingSummary';
import type { ChosenSlot } from './DateTimeStep';

export interface DetailsStepProps {
  service: PublicService;
  chosen: ChosenSlot;
  timeZone: string;
  onBack: () => void;
}

/** Step 3 of 5. Phase B3 replaces the placeholder with the contact details form. */
export function DetailsStep({ service, chosen, timeZone, onBack }: DetailsStepProps) {
  const { t } = useI18n();

  return (
    <section>
      <StepHeader
        current={stepNumber('details')}
        total={BOOKING_STEPS.length}
        title={t(STEP_TITLES.details)}
        onBack={onBack}
      />
      <BookingSummary service={service} slot={chosen} timeZone={timeZone} />
      <p className="mt-6 text-center text-neutral-500">{t('details.comingSoon')}</p>
    </section>
  );
}

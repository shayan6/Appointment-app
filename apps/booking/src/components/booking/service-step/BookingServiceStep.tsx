import type { PublicService } from '@appt/shared';
import { useI18n } from '../../../i18n/useI18n';
import { BOOKING_STEPS, STEP_TITLES, stepNumber } from '../../../utils/booking-steps';
import { UiStatusMessage } from '../../ui/status-message/UiStatusMessage';
import { BookingServiceCard } from '../service-card/BookingServiceCard';
import { BookingStepHeader } from '../step-header/BookingStepHeader';

export interface BookingServiceStepProps {
  services: PublicService[];
  selectedServiceId: string | null;
  onSelect: (serviceId: string) => void;
}

/** Step 1 of 5: the customer picks a service. */
export function BookingServiceStep({
  services,
  selectedServiceId,
  onSelect,
}: BookingServiceStepProps) {
  const { t } = useI18n();
  const title = t(STEP_TITLES.service);

  if (services.length === 0) {
    return <UiStatusMessage title={title} body={t('service.none')} />;
  }

  return (
    <section>
      <BookingStepHeader
        current={stepNumber('service')}
        total={BOOKING_STEPS.length}
        title={title}
        hint={t('service.hint')}
      />
      <div role="radiogroup" aria-label={title} className="flex flex-col gap-3">
        {services.map((service) => (
          <BookingServiceCard
            key={service.id}
            service={service}
            isSelected={service.id === selectedServiceId}
            onSelect={onSelect}
          />
        ))}
      </div>
    </section>
  );
}

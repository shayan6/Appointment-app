import type { ConfirmResponse, PublicBusiness, PublicService } from '@appt/shared';
import { useI18n } from '../../../i18n/useI18n';
import { BOOKING_STEPS, STEP_TITLES, stepNumber } from '../../../utils/booking-steps';
import { CHANNEL_LABELS } from '../../../utils/contact-details';
import { formatList, formatPhone, isolate } from '../../../utils/format';
import { buildIcs, downloadFile } from '../../../utils/ics';
import { UiButton } from '../../ui/button/UiButton';
import type { ChosenSlot } from '../date-time-step/BookingDateTimeStep';
import { BookingStepHeader } from '../step-header/BookingStepHeader';
import { BookingSummary } from '../summary/BookingSummary';

export interface BookingDoneStepProps {
  business: PublicBusiness;
  service: PublicService;
  chosen: ChosenSlot;
  booking: ConfirmResponse;
  onBookAnother: () => void;
}

/** Step 5 of 5: the reference, what happens next, and "Add to calendar". */
export function BookingDoneStep({
  business,
  service,
  chosen,
  booking,
  onBookAnother,
}: BookingDoneStepProps) {
  const { t, locale } = useI18n();
  const channels = booking.reminderChannels.map((channel) => t(CHANNEL_LABELS[channel]));

  function handleAddToCalendar() {
    const ics = buildIcs({
      uid: `${booking.refCode}@${business.slug}`,
      title: `${service.name} · ${business.name}`,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      description: t('done.calendarReference', { reference: booking.refCode }),
      location: business.address,
    });
    downloadFile(`booking-${booking.refCode}.ics`, ics, 'text/calendar;charset=utf-8');
  }

  return (
    <section className="flex flex-col gap-4">
      <div>
        <BookingStepHeader
          current={stepNumber('done')}
          total={BOOKING_STEPS.length}
          title={t(STEP_TITLES.done)}
          hint={t('done.hint', { business: isolate(business.name) })}
        />
        <BookingSummary service={service} slot={chosen} timeZone={business.timezone} />
      </div>

      <div className="rounded-xl border-2 border-teal-600 bg-white p-5 text-center">
        <p className="text-sm text-neutral-600">{t('done.reference')}</p>
        <p className="mt-1 font-mono text-3xl font-semibold tracking-widest" dir="ltr">
          {booking.refCode}
        </p>
        <p className="mt-2 text-sm text-neutral-500">{t('done.referenceHint')}</p>
      </div>

      <p className="text-neutral-700">
        {channels.length > 0
          ? t('done.reminders', {
              channels: formatList(channels, locale),
              phone: isolate(formatPhone(booking.phone)),
            })
          : t('done.noReminders')}
      </p>
      <p className="text-neutral-700">{t('confirm.payBody')}</p>

      <div className="flex flex-col gap-2">
        <UiButton onClick={handleAddToCalendar}>{t('done.addToCalendar')}</UiButton>
        <UiButton variant="secondary" onClick={onBookAnother}>
          {t('done.bookAnother')}
        </UiButton>
      </div>
    </section>
  );
}

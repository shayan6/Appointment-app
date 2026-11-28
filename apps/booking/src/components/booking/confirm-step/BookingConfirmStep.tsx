import { normalizePhone, type PublicService } from '@appt/shared';
import type { MessageKey } from '../../../i18n/messages';
import { useI18n } from '../../../i18n/useI18n';
import { BOOKING_STEPS, STEP_TITLES, stepNumber } from '../../../utils/booking-steps';
import { CHANNEL_LABELS, type ContactDetails } from '../../../utils/contact-details';
import { formatList, formatPhone } from '../../../utils/format';
import { UiNotice } from '../../ui/notice/UiNotice';
import type { ChosenSlot } from '../date-time-step/BookingDateTimeStep';
import { BookingStepHeader } from '../step-header/BookingStepHeader';
import { BookingSummary } from '../summary/BookingSummary';

export interface BookingConfirmStepProps {
  service: PublicService;
  chosen: ChosenSlot;
  timeZone: string;
  details: ContactDetails;
  /** Why the last confirm attempt failed, if it did */
  error: MessageKey | null;
  onBack: () => void;
}

/** Step 4 of 5: everything in one place before booking. The footer has the Confirm button. */
export function BookingConfirmStep({
  service,
  chosen,
  timeZone,
  details,
  error,
  onBack,
}: BookingConfirmStepProps) {
  const { t, locale } = useI18n();
  const phone = normalizePhone(details.phone);
  const notes = details.notes.trim();
  const reminders =
    details.reminderChannels.length > 0
      ? formatList(
          details.reminderChannels.map((channel) => t(CHANNEL_LABELS[channel])),
          locale,
        )
      : t('confirm.noReminders');

  return (
    <section className="flex flex-col gap-4">
      <div>
        <BookingStepHeader
          current={stepNumber('confirm')}
          total={BOOKING_STEPS.length}
          title={t(STEP_TITLES.confirm)}
          hint={t('confirm.hint')}
          onBack={onBack}
        />
        <BookingSummary service={service} slot={chosen} timeZone={timeZone} />
      </div>

      <dl className="rounded-xl border border-neutral-200 bg-white p-4 text-sm">
        <dt className="text-neutral-500">{t('confirm.customer')}</dt>
        <dd className="mt-0.5 font-medium">
          <bdi>{details.name.trim()}</bdi> ·{' '}
          <bdi dir="ltr">{phone ? formatPhone(phone) : details.phone}</bdi>
        </dd>
        <dt className="mt-3 text-neutral-500">{t('confirm.reminders')}</dt>
        <dd className="mt-0.5 font-medium">{reminders}</dd>
        {notes && (
          <>
            <dt className="mt-3 text-neutral-500">{t('confirm.notes')}</dt>
            <dd className="mt-0.5 whitespace-pre-line">
              <bdi>{notes}</bdi>
            </dd>
          </>
        )}
      </dl>

      <div className="rounded-xl bg-teal-50 p-4 text-sm text-teal-900">
        <p className="font-medium">{t('confirm.payTitle')}</p>
        <p className="mt-0.5">{t('confirm.payBody')}</p>
      </div>

      {error && <UiNotice tone="error">{t(error)}</UiNotice>}
    </section>
  );
}

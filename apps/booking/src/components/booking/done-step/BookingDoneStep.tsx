import { useState } from 'react';
import {
  CUSTOMER_CHANGE_CUTOFF_MINUTES,
  type ConfirmResponse,
  type PublicBusiness,
  type PublicService,
} from '@appt/shared';
import { useI18n } from '../../../i18n/useI18n';
import { buildManageLink } from '../../../utils/booking-link';
import { BOOKING_STEPS, STEP_TITLES, stepNumber } from '../../../utils/booking-steps';
import { CHANNEL_LABELS } from '../../../utils/contact-details';
import {
  formatInstantDate,
  formatList,
  formatPhone,
  formatTime,
  isolate,
} from '../../../utils/format';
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
  const manageLink = buildManageLink({ ref: booking.refCode, token: booking.manageToken });
  const cutoffHours = CUSTOMER_CHANGE_CUTOFF_MINUTES / 60;

  function handleAddToCalendar() {
    const ics = buildIcs({
      uid: `${booking.refCode}@${business.slug}`,
      title: `${service.name} · ${business.name}`,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      description: [
        t('done.calendarReference', { reference: booking.refCode }),
        t('done.calendarManage', { link: manageLink }),
      ].join('\n'),
      location: business.address,
    });
    downloadFile(`booking-${booking.refCode}.ics`, ics, 'text/calendar;charset=utf-8');
  }

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(manageLink);
      setIsCopied(true);
    } catch (error) {
      // Some browsers refuse; the link is on screen to copy by hand.
      console.error('Could not copy the link', error);
    }
  }

  const [isCopied, setIsCopied] = useState(false);

  /** When and how they'll be reminded, as the API scheduled it. */
  function reminderText(): string {
    if (channels.length === 0) return t('done.noReminders');
    if (!booking.reminderSendAt) return t('done.remindersTooSoon');
    return t('done.reminders', {
      date: formatInstantDate(booking.reminderSendAt, locale, business.timezone),
      time: isolate(formatTime(booking.reminderSendAt, locale, business.timezone)),
      channels: formatList(channels, locale),
      phone: isolate(formatPhone(booking.phone)),
    });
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

      <p className="text-neutral-700">{reminderText()}</p>
      <p className="text-neutral-700">{t('confirm.payBody')}</p>

      <div className="rounded-xl border border-neutral-200 bg-white p-4">
        <h2 className="font-semibold">{t('done.manageTitle')}</h2>
        <p className="mt-1 text-sm text-neutral-600">
          {t('done.manageBody', { hours: cutoffHours })}
        </p>
        <a
          href={manageLink}
          className="mt-2 block break-all text-sm text-teal-700 underline"
          dir="ltr"
        >
          {manageLink}
        </a>
        <button
          type="button"
          onClick={handleCopyLink}
          className="mt-3 text-sm font-medium text-teal-700 hover:text-teal-900"
        >
          {isCopied ? t('done.copied') : t('done.copyLink')}
        </button>
      </div>

      <div className="flex flex-col gap-2">
        <UiButton onClick={handleAddToCalendar}>{t('done.addToCalendar')}</UiButton>
        <UiButton variant="secondary" onClick={onBookAnother}>
          {t('done.bookAnother')}
        </UiButton>
      </div>
    </section>
  );
}

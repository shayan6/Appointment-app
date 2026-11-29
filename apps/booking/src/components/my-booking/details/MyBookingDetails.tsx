import {
  CUSTOMER_CHANGE_CUTOFF_MINUTES,
  type AppointmentStatus,
  type MyBookingResponse,
} from '@appt/shared';
import type { MessageKey } from '../../../i18n/messages';
import { useI18n } from '../../../i18n/useI18n';
import { CHANNEL_LABELS } from '../../../utils/contact-details';
import { formatList, formatPhone, formatWhen, isolate, localDateOf } from '../../../utils/format';
import { BookingSummary } from '../../booking/summary/BookingSummary';

const STATUS_LABELS: Record<AppointmentStatus, MessageKey> = {
  confirmed: 'myBooking.status.confirmed',
  completed: 'myBooking.status.completed',
  no_show: 'myBooking.status.no_show',
  cancelled: 'myBooking.status.cancelled',
};

const STATUS_STYLES: Record<AppointmentStatus, string> = {
  confirmed: 'bg-teal-50 text-teal-800',
  completed: 'bg-green-50 text-green-800',
  no_show: 'bg-amber-50 text-amber-800',
  cancelled: 'bg-neutral-100 text-neutral-600',
};

export interface MyBookingDetailsProps {
  data: MyBookingResponse;
  /** For "has this passed?"; the current time unless a test gives one */
  now?: Date;
}

/** The customer's booking: status, service and time, reference, contact, reminders, and whether it can still change. */
export function MyBookingDetails({ data, now = new Date() }: MyBookingDetailsProps) {
  const { t, locale } = useI18n();
  const { booking, business } = data;
  const timeZone = business.timezone;
  const channels = booking.reminderChannels.map((channel) => t(CHANNEL_LABELS[channel]));
  const hasEnded = new Date(booking.endsAt) <= now;
  const slot = {
    date: localDateOf(booking.startsAt, timeZone),
    slot: { startsAt: booking.startsAt, endsAt: booking.endsAt, isAvailable: true },
  };

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">{t('myBooking.title')}</h1>
        <span
          className={`rounded-full px-3 py-1 text-sm font-medium ${STATUS_STYLES[booking.status]}`}
        >
          {t(STATUS_LABELS[booking.status])}
        </span>
      </div>

      <BookingSummary service={booking.service} slot={slot} timeZone={timeZone} />

      <dl className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4">
        <div>
          <dt className="text-sm text-neutral-500">{t('myBooking.reference')}</dt>
          <dd className="font-mono text-lg font-semibold tracking-widest" dir="ltr">
            {booking.refCode}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-neutral-500">{t('confirm.customer')}</dt>
          {/* Two lines: a comma between a name and a number gets reordered on the Urdu page. */}
          <dd>
            <bdi>{booking.customerName}</bdi>
          </dd>
          <dd dir="ltr" className="text-start">
            {formatPhone(booking.phone)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-neutral-500">{t('confirm.reminders')}</dt>
          <dd>{channels.length > 0 ? formatList(channels, locale) : t('confirm.noReminders')}</dd>
        </div>
        {business.address && (
          <div>
            <dt className="text-sm text-neutral-500">{t('myBooking.address')}</dt>
            <dd>
              <bdi>{business.address}</bdi>
            </dd>
          </div>
        )}
      </dl>

      {booking.status === 'cancelled' && (
        <p className="text-neutral-700">{t('myBooking.cancelledBody')}</p>
      )}
      {booking.status === 'confirmed' && data.canChange && data.changeableUntil && (
        <p className="text-neutral-700">
          {t('myBooking.changeUntil', {
            when: formatWhen(data.changeableUntil, locale, timeZone, t),
          })}
        </p>
      )}
      {booking.status === 'confirmed' && !data.canChange && (
        <p className="text-neutral-700">
          {hasEnded
            ? t('myBooking.past')
            : t('myBooking.tooLate', { hours: CUSTOMER_CHANGE_CUTOFF_MINUTES / 60 })}
        </p>
      )}
      {business.phone && booking.status === 'confirmed' && (
        <a
          href={`tel:${business.phone}`}
          className="text-center font-medium text-teal-700 underline"
        >
          {t('myBooking.call', { phone: isolate(formatPhone(business.phone)) })}
        </a>
      )}
    </section>
  );
}

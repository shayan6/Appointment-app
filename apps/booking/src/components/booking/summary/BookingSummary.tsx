import type { PublicService, PublicSlot } from '@appt/shared';
import { useI18n } from '../../../i18n/useI18n';
import {
  formatDate,
  formatDuration,
  formatPrice,
  formatTime,
  isolate,
} from '../../../utils/format';

export interface BookingSummaryProps {
  service: PublicService;
  /** The chosen time, once there is one */
  slot?: { date: string; slot: PublicSlot } | null;
  timeZone: string;
}

/** What the customer has chosen so far: service, duration and price, and the time if chosen. */
export function BookingSummary({ service, slot, timeZone }: BookingSummaryProps) {
  const { t, locale } = useI18n();

  return (
    <div className="rounded-xl border border-neutral-200 bg-white p-4">
      <p className="text-start font-medium">
        <bdi>{service.name}</bdi>
      </p>
      <p className="mt-1 text-sm text-neutral-600">
        {formatDuration(service.durationMinutes, t)} · {formatPrice(service.price, locale, t)}
      </p>
      {slot && (
        <p className="mt-2 font-medium text-teal-800">
          {t('summary.when', {
            date: formatDate(slot.date, locale, 'long'),
            time: isolate(formatTime(slot.slot.startsAt, locale, timeZone)),
          })}
        </p>
      )}
    </div>
  );
}

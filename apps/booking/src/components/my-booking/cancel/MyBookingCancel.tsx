import type { MyBookingResponse } from '@appt/shared';
import { useI18n } from '../../../i18n/useI18n';
import { localDateOf } from '../../../utils/format';
import { BookingSummary } from '../../booking/summary/BookingSummary';
import { UiNotice } from '../../ui/notice/UiNotice';

export interface MyBookingCancelProps {
  data: MyBookingResponse;
  /** Why the last try failed, if it did */
  error: string | null;
}

/** "Cancel this booking?" with what's being cancelled. The buttons sit in the page's footer. */
export function MyBookingCancel({ data, error }: MyBookingCancelProps) {
  const { t } = useI18n();
  const { booking, business } = data;
  const slot = {
    date: localDateOf(booking.startsAt, business.timezone),
    slot: { startsAt: booking.startsAt, endsAt: booking.endsAt, isAvailable: true },
  };

  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">{t('myBooking.cancelTitle')}</h1>
        <p className="mt-1 text-neutral-600">{t('myBooking.cancelBody')}</p>
      </div>
      <BookingSummary service={booking.service} slot={slot} timeZone={business.timezone} />
      {error && <UiNotice tone="error">{error}</UiNotice>}
    </section>
  );
}

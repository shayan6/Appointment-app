import { Link } from 'react-router';
import type { BookingConflict } from '@appt/shared';
import { formatDateTime } from '../../../utils/format';
import { localDateOf } from '../../../utils/local-date';
import { Wrapper } from './UiBookingConflicts.styles';

export interface UiBookingConflictsProps {
  conflicts: BookingConflict[];
  timeZone: string;
}

/**
 * Upcoming bookings that fall outside the opening hours or on a day off.
 * They stay booked; the owner decides whether to contact the customer or move them.
 */
export function UiBookingConflicts({ conflicts, timeZone }: UiBookingConflictsProps) {
  if (conflicts.length === 0) return null;
  const count = conflicts.length === 1 ? '1 booking is' : `${conflicts.length} bookings are`;

  return (
    <Wrapper
      type="warning"
      showIcon
      title={`${count} outside your opening hours`}
      description={
        <>
          <p>These are still booked. Open one to move it to another time or cancel it.</p>
          <ul>
            {conflicts.map((conflict) => (
              <li key={conflict.appointmentId}>
                <Link
                  to={`/appointments?date=${localDateOf(conflict.startsAt, timeZone)}&appointment=${conflict.appointmentId}`}
                >
                  {formatDateTime(conflict.startsAt, timeZone)}
                </Link>
                : {conflict.customerName}, {conflict.serviceName} ({conflict.refCode})
              </li>
            ))}
          </ul>
        </>
      }
    />
  );
}

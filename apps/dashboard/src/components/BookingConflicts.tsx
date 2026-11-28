import { Alert } from 'antd';
import type { BookingConflict } from '@appt/shared';
import { formatDateTime } from '../utils/format';

export interface BookingConflictsProps {
  conflicts: BookingConflict[];
  timeZone: string;
}

/**
 * Upcoming bookings that fall outside the opening hours or on a day off.
 * They stay booked; the owner decides whether to contact the customer or move them.
 */
export function BookingConflicts({ conflicts, timeZone }: BookingConflictsProps) {
  if (conflicts.length === 0) return null;
  const count = conflicts.length === 1 ? '1 booking is' : `${conflicts.length} bookings are`;

  return (
    <Alert
      type="warning"
      showIcon
      style={{ marginBottom: 24 }}
      title={`${count} outside your opening hours`}
      description={
        <>
          <p style={{ margin: '4px 0 8px' }}>
            These are still booked. Contact the customers, or move the bookings once the schedule
            page is ready.
          </p>
          <ul style={{ margin: 0, paddingInlineStart: 20 }}>
            {conflicts.map((conflict) => (
              <li key={conflict.appointmentId}>
                {formatDateTime(conflict.startsAt, timeZone)}: {conflict.customerName},{' '}
                {conflict.serviceName} ({conflict.refCode})
              </li>
            ))}
          </ul>
        </>
      }
    />
  );
}

import type { ReminderSendTime } from '@appt/shared';
import { addDays, addMinutes, localDateTimeOf, localTimeToUtc } from '../../utils/time.js';

/**
 * Messages go out only between these local times (minutes after midnight), so
 * nobody is woken by a reminder. Anything due outside waits for the morning.
 */
export const SENDING_HOURS = { from: 8 * 60, until: 21 * 60 };

/**
 * When the reminder for an appointment goes out, or null when there's none:
 * its time (moved into sending hours) has already passed, as for a booking made
 * the evening before, or would fall at or after the appointment itself.
 */
export function reminderSendAt(input: {
  startsAt: Date;
  sendTime: ReminderSendTime;
  timezone: string;
  now: Date;
}): Date | null {
  const planned = plannedTime(input.startsAt, input.sendTime, input.timezone);
  const sendAt = withinSendingHours(planned, input.timezone);
  if (sendAt <= input.now || sendAt >= input.startsAt) return null;
  return sendAt;
}

/** The business's chosen moment, before moving it into sending hours. */
function plannedTime(startsAt: Date, sendTime: ReminderSendTime, timezone: string): Date {
  switch (sendTime) {
    case '24_hours_before':
      return addMinutes(startsAt, -24 * 60);
    case 'day_before_10':
      return atTheDayBefore(startsAt, 10 * 60, timezone);
    case 'day_before_18':
      return atTheDayBefore(startsAt, 18 * 60, timezone);
  }
}

/** A clock time on the local day before the appointment. */
function atTheDayBefore(startsAt: Date, minuteOfDay: number, timezone: string): Date {
  const { date } = localDateTimeOf(startsAt, timezone);
  return localTimeToUtc(addDays(date, -1), minuteOfDay, timezone);
}

/** The instant itself when it's within sending hours, otherwise the next morning's start. */
export function withinSendingHours(instant: Date, timezone: string): Date {
  const { date, minuteOfDay } = localDateTimeOf(instant, timezone);
  if (minuteOfDay < SENDING_HOURS.from) return localTimeToUtc(date, SENDING_HOURS.from, timezone);
  if (minuteOfDay >= SENDING_HOURS.until) {
    return localTimeToUtc(addDays(date, 1), SENDING_HOURS.from, timezone);
  }
  return instant;
}

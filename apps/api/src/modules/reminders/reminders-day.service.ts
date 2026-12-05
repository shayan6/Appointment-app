import { ErrorCodes, type DayReminder, type RemindersResponse } from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { BusinessRow } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import { addDays, localDateOf, localDayRange, type LocalDate } from '../../utils/time.js';
import type { FeatureService } from '../features/features.service.js';
import { assertChannelsOffered } from './reminder-channels.js';
import { withinSendingHours } from './reminder-times.js';
import {
  findDayReminder,
  findReminderForUpdate,
  findRemindersForAppointmentsIn,
  updateReminder,
  type DayReminderRow,
} from './reminders.repository.js';

/** The reminders for one day's appointments: tomorrow's unless a date is given. */
export async function listDayReminders(
  db: Knex,
  business: BusinessRow,
  date?: LocalDate,
  now = new Date(),
): Promise<RemindersResponse> {
  const day = date ?? addDays(localDateOf(now, business.timezone), 1);
  const rows = await findRemindersForAppointmentsIn(
    db,
    business.id,
    localDayRange(day, business.timezone),
  );
  return { date: day, timezone: business.timezone, reminders: rows.map(toDayReminder) };
}

/**
 * Tries a failed reminder again: it goes out with the next run of the reminder
 * task (within sending hours). Only for a confirmed appointment that hasn't
 * started, on a channel the business still offers.
 */
export async function retryReminder(
  db: Knex,
  features: FeatureService,
  business: BusinessRow,
  reminderId: string,
  now = new Date(),
): Promise<DayReminder> {
  await db.transaction(async (trx) => {
    const reminder = await findReminderForUpdate(trx, business.id, reminderId);
    if (!reminder) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Reminder not found');
    if (reminder.status !== 'failed') {
      throw new AppError(
        409,
        ErrorCodes.INVALID_STATUS_CHANGE,
        `Only a failed reminder can be retried; this one is ${reminder.status}`,
      );
    }
    const sendAt = withinSendingHours(now, business.timezone);
    if (reminder.appointmentStatus !== 'confirmed' || sendAt >= reminder.startsAt) {
      throw new AppError(
        409,
        ErrorCodes.INVALID_STATUS_CHANGE,
        'The appointment is no longer upcoming, so there is nothing to remind about',
      );
    }
    await assertChannelsOffered(features, business, [reminder.channel]);
    await updateReminder(trx, reminder.id, {
      status: 'scheduled',
      attempts: 0,
      lastError: null,
      sendAt,
    });
  });

  const row = await findDayReminder(db, business.id, reminderId);
  if (!row) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Reminder not found');
  return toDayReminder(row);
}

function toDayReminder(row: DayReminderRow): DayReminder {
  return {
    id: row.id,
    channel: row.channel,
    status: row.status,
    sendAt: row.sendAt.toISOString(),
    sentAt: row.sentAt?.toISOString() ?? null,
    attempts: row.attempts,
    lastError: row.lastError,
    appointment: {
      id: row.appointmentId,
      refCode: row.refCode,
      startsAt: row.startsAt.toISOString(),
      status: ownerVisibleStatus(row.appointmentStatus),
      serviceName: row.serviceName,
      customerName: row.customerName,
      customerPhone: row.customerPhone,
    },
  };
}

/** Reminders only exist for confirmed bookings, never for holds. */
function ownerVisibleStatus(status: DayReminderRow['appointmentStatus']) {
  if (status === 'held' || status === 'expired') throw new Error(`Reminder on a ${status} hold`);
  return status;
}

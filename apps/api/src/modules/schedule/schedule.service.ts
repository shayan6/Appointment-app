import {
  ErrorCodes,
  type BookingConflict,
  type OpeningHoursDay,
  type OpeningHoursResponse,
  type TimeOffEntry,
  type TimeOffResponse,
  type openingHoursRequest,
  type timeOffInput,
} from '@appt/shared';
import type { z } from 'zod';
import { isPgError, PG_EXCLUSION_VIOLATION, type Knex } from '../../db/knex.js';
import type { BusinessRow, OpeningHoursRow, TimeOffRow } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import {
  addDays,
  formatTimeOfDay,
  isoWeekday,
  localDateOf,
  localDateTimeOf,
  localTimeToUtc,
  parseTimeOfDay,
} from '../../utils/time.js';
import { findOpeningHours } from '../slots/slots.repository.js';

const DAY_MINUTES = 24 * 60;

// ── Opening hours ───────────────────────────────────────────────────────

export async function getOpeningHours(
  db: Knex,
  business: BusinessRow,
  now: Date = new Date(),
): Promise<OpeningHoursResponse> {
  const rows = await findOpeningHours(db, business.id);
  return {
    days: toWeek(rows),
    conflicts: await findBookingConflicts(db, business, now),
  };
}

/**
 * Replaces the whole week in one go. Bookings are never cancelled: the response lists
 * upcoming bookings that now fall outside the hours, so the owner can decide.
 */
export async function setOpeningHours(
  db: Knex,
  business: BusinessRow,
  week: z.infer<typeof openingHoursRequest>,
  now: Date = new Date(),
): Promise<OpeningHoursResponse> {
  try {
    await db.transaction(async (trx) => {
      await trx('opening_hours').where({ businessId: business.id }).delete();
      const rows = week.days.flatMap((day) =>
        day.intervals.map((interval) => ({
          businessId: business.id,
          weekday: day.weekday,
          opensAt: interval.opensAt,
          closesAt: interval.closesAt,
        })),
      );
      if (rows.length > 0) await trx('opening_hours').insert(rows);
    });
  } catch (err) {
    // The request is checked first; this is the database's own guard.
    if (isPgError(err, PG_EXCLUSION_VIOLATION)) {
      throw new AppError(400, ErrorCodes.VALIDATION, 'Times on the same day overlap');
    }
    throw err;
  }
  return getOpeningHours(db, business, now);
}

/** Opening-hours rows as seven days, Monday first, with "HH:MM" times. */
function toWeek(rows: OpeningHoursRow[]): OpeningHoursDay[] {
  return [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday,
    intervals: rows
      .filter((row) => row.weekday === weekday)
      .map((row) => ({
        opensAt: formatTimeOfDay(parseTimeOfDay(row.opensAt)),
        closesAt: formatTimeOfDay(parseTimeOfDay(row.closesAt)),
      })),
  }));
}

// ── Time off ────────────────────────────────────────────────────────────

/** Closures that haven't ended yet, soonest first. */
export async function listTimeOff(
  db: Knex,
  business: BusinessRow,
  now: Date = new Date(),
): Promise<TimeOffEntry[]> {
  const rows = await db('time_off')
    .where({ businessId: business.id })
    .andWhere('endsAt', '>', now)
    .orderBy('startsAt');
  return rows.map((row) => toTimeOffEntry(row, business.timezone));
}

/** Closes the business for whole days, midnight to midnight in its own time zone. */
export async function addTimeOff(
  db: Knex,
  business: BusinessRow,
  input: z.infer<typeof timeOffInput>,
  now: Date = new Date(),
): Promise<TimeOffResponse> {
  const [row] = await db('time_off')
    .insert({
      businessId: business.id,
      startsAt: localTimeToUtc(input.startDate, 0, business.timezone),
      endsAt: localTimeToUtc(addDays(input.endDate, 1), 0, business.timezone),
      reason: input.reason,
    })
    .returning('*');
  if (!row) throw new Error('Could not add the time off');
  return {
    timeOff: toTimeOffEntry(row, business.timezone),
    conflicts: await findBookingConflicts(db, business, now),
  };
}

export async function deleteTimeOff(db: Knex, businessId: string, id: string): Promise<void> {
  const count = await db('time_off').where({ id, businessId }).delete();
  if (count === 0) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Time off not found');
}

function toTimeOffEntry(row: TimeOffRow, timeZone: string): TimeOffEntry {
  return {
    id: row.id,
    startDate: localDateOf(row.startsAt, timeZone),
    // endsAt is midnight after the last day off
    endDate: localDateOf(new Date(row.endsAt.getTime() - 1), timeZone),
    reason: row.reason,
  };
}

// ── Bookings that no longer fit ─────────────────────────────────────────

/**
 * Upcoming confirmed bookings that fall outside the opening hours or inside a closure.
 * Each must fit wholly inside one opening interval of its own local day.
 */
export async function findBookingConflicts(
  db: Knex,
  business: BusinessRow,
  now: Date,
): Promise<BookingConflict[]> {
  const bookings: {
    id: string;
    refCode: string;
    startsAt: Date;
    endsAt: Date;
    customerName: string;
    serviceName: string;
  }[] = await db('appointments as a')
    .join('customers as c', 'c.id', 'a.customerId')
    .join('services as s', 's.id', 'a.serviceId')
    .where('a.businessId', business.id)
    .andWhere('a.status', 'confirmed')
    .andWhereRaw('upper(a.during) > ?', [now])
    .select(
      'a.id',
      'a.refCode',
      db.raw('lower(a.during) as starts_at'),
      db.raw('upper(a.during) as ends_at'),
      'c.name as customerName',
      's.name as serviceName',
    )
    .orderByRaw('lower(a.during)');
  if (bookings.length === 0) return [];

  const hours = await findOpeningHours(db, business.id);
  const closures: Pick<TimeOffRow, 'startsAt' | 'endsAt'>[] = await db('time_off')
    .where({ businessId: business.id })
    .andWhere('endsAt', '>', now)
    .select('startsAt', 'endsAt');

  return bookings
    .filter((booking) => !fitsSchedule(booking, hours, closures, business.timezone))
    .map((booking) => ({
      appointmentId: booking.id,
      refCode: booking.refCode,
      startsAt: booking.startsAt.toISOString(),
      endsAt: booking.endsAt.toISOString(),
      customerName: booking.customerName,
      serviceName: booking.serviceName,
    }));
}

function fitsSchedule(
  booking: { startsAt: Date; endsAt: Date },
  hours: OpeningHoursRow[],
  closures: Pick<TimeOffRow, 'startsAt' | 'endsAt'>[],
  timeZone: string,
): boolean {
  const isClosed = closures.some(
    (closure) => booking.startsAt < closure.endsAt && booking.endsAt > closure.startsAt,
  );
  if (isClosed) return false;

  const start = localDateTimeOf(booking.startsAt, timeZone);
  const end = localDateTimeOf(booking.endsAt, timeZone);
  let endMinute: number;
  if (end.date === start.date) endMinute = end.minuteOfDay;
  else if (end.date === addDays(start.date, 1) && end.minuteOfDay === 0) endMinute = DAY_MINUTES;
  else return false;

  const weekday = isoWeekday(start.date);
  return hours.some(
    (row) =>
      row.weekday === weekday &&
      parseTimeOfDay(row.opensAt) <= start.minuteOfDay &&
      endMinute <= parseTimeOfDay(row.closesAt),
  );
}

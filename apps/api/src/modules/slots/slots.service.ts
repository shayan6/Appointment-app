import { ErrorCodes } from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { BusinessRow, ServiceRow } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import {
  addDays,
  localDateOf,
  localTimeToUtc,
  parseTimeOfDay,
  type LocalDate,
} from '../../utils/time.js';
import { findBusinessById } from '../businesses/businesses.repository.js';
import { findService } from '../services/services.repository.js';
import { computeSlots, type DaySlots, type Slot } from './slot-engine.js';
import { findBusyRanges, findOpeningHours, findTimeOff } from './slots.repository.js';

/** Start times every 15 minutes. Becomes a business setting if clients need it. */
export const SLOT_STEP_MINUTES = 15;
/** Customers can't book less than an hour ahead. */
export const MIN_NOTICE_MINUTES = 60;
/** Owners book phone calls and walk-ins, so any time from now on is fine. */
export const OWNER_MIN_NOTICE_MINUTES = 0;
/** How far ahead slots can be requested in one call. */
export const MAX_DAYS_PER_REQUEST = 31;

export type SlotsQuery = {
  businessId: string;
  serviceId: string;
  fromDate: LocalDate;
  days: number;
  now?: Date;
  /** Ignore this appointment's own time (when rescheduling it). */
  excludeAppointmentId?: string;
  /** Defaults to MIN_NOTICE_MINUTES (customers). */
  minNoticeMinutes?: number;
  /** Allow a hidden service: an existing appointment can still be moved after its service is hidden. */
  allowInactiveService?: boolean;
};

export type SlotsResult = { business: BusinessRow; service: ServiceRow; days: DaySlots[] };

export async function getSlots(db: Knex, query: SlotsQuery): Promise<SlotsResult> {
  const now = query.now ?? new Date();
  const days = Math.min(Math.max(query.days, 1), MAX_DAYS_PER_REQUEST);
  const { business, service } = await loadBookableService(db, query);

  // Load a day extra on each side so time-zone edges are covered.
  const range = {
    startsAt: localTimeToUtc(addDays(query.fromDate, -1), 0, business.timezone),
    endsAt: localTimeToUtc(addDays(query.fromDate, days + 1), 0, business.timezone),
  };
  // One after another, not Promise.all: inside a transaction these share one connection.
  const openingHours = await findOpeningHours(db, business.id);
  const timeOff = await findTimeOff(db, business.id, range);
  const busy = await findBusyRanges(db, business.id, range, now, query.excludeAppointmentId);

  return {
    business,
    service,
    days: computeSlots({
      fromDate: query.fromDate,
      days,
      timeZone: business.timezone,
      openingHours: openingHours.map((row) => ({
        weekday: row.weekday,
        opensAtMinute: parseTimeOfDay(row.opensAt),
        closesAtMinute: parseTimeOfDay(row.closesAt),
      })),
      timeOff,
      busy,
      durationMinutes: service.durationMinutes,
      stepMinutes: SLOT_STEP_MINUTES,
      minNoticeMinutes: query.minNoticeMinutes ?? MIN_NOTICE_MINUTES,
      now,
    }),
  };
}

export type BookableSlot = { business: BusinessRow; service: ServiceRow; slot: Slot };

/**
 * Checks that `startsAt` is a free slot for the service right now.
 * Throws SLOT_UNAVAILABLE if it isn't a slot at all, SLOT_TAKEN if it's taken.
 * This is the friendly check; the database's no_overlap constraint is the final guard.
 */
export async function assertSlotBookable(
  db: Knex,
  query: Omit<SlotsQuery, 'fromDate' | 'days'> & { startsAt: Date },
): Promise<BookableSlot> {
  const business = await findBusinessById(db, query.businessId);
  if (!business) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');

  const result = await getSlots(db, {
    ...query,
    fromDate: localDateOf(query.startsAt, business.timezone),
    days: 1,
  });
  const slot = result.days[0]?.slots.find(
    (candidate) => candidate.startsAt.getTime() === query.startsAt.getTime(),
  );

  if (!slot) {
    throw new AppError(409, ErrorCodes.SLOT_UNAVAILABLE, 'This time is not available for booking');
  }
  if (!slot.isAvailable) {
    throw new AppError(409, ErrorCodes.SLOT_TAKEN, 'This time has just been booked');
  }
  return { business: result.business, service: result.service, slot };
}

async function loadBookableService(
  db: Knex,
  query: Pick<SlotsQuery, 'businessId' | 'serviceId' | 'allowInactiveService'>,
) {
  const business = await findBusinessById(db, query.businessId);
  const service = await findService(db, query.businessId, query.serviceId);
  if (!business || !service || (!service.isActive && !query.allowInactiveService)) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, 'Service not found');
  }
  return { business, service };
}

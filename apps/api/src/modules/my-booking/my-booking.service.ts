import { timingSafeEqual } from 'node:crypto';
import {
  APPOINTMENT_STATUSES,
  CUSTOMER_CHANGE_CUTOFF_MINUTES,
  CUSTOMER_FACING_FEATURES,
  ErrorCodes,
  type AppointmentStatus,
  type MyBookingResponse,
  type SlotsResponse,
} from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { BusinessRow } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import { normalizeRefCode } from '../../utils/ref-code.js';
import { addMinutes, localDateOf } from '../../utils/time.js';
import { hashToken } from '../../utils/tokens.js';
import { cancelAppointment, rescheduleAppointment } from '../bookings/bookings.service.js';
import { findBusinessById } from '../businesses/businesses.repository.js';
import type { FeatureService } from '../features/features.service.js';
import type { MessagingService } from '../messaging/messaging.service.js';
import { getEffectiveFeatures } from '../reminders/reminder-channels.js';
import { getSlots } from '../slots/slots.service.js';
import { findBookingByRefCode, type MyBookingRow } from './my-booking.repository.js';

/** What the customer's link carries: the booking reference and its secret token. */
export type ManageLink = { ref: string; token: string };

/**
 * The booking behind a manage link. Anything wrong (unknown reference, wrong
 * or missing token, a dashboard booking from before links were sent) is the
 * same 404, so the answer never says whether a reference exists.
 */
async function findByLink(db: Knex, link: ManageLink) {
  const refCode = normalizeRefCode(link.ref);
  const row = refCode ? await findBookingByRefCode(db, refCode) : undefined;
  if (
    !row?.manageTokenHash ||
    !isOwnerVisible(row.status) ||
    !tokenMatches(link.token, row.manageTokenHash)
  ) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, 'Booking not found');
  }
  // Holds and expired holds never have a link, so only these statuses get here.
  const status: AppointmentStatus = row.status;
  const business = await findBusinessById(db, row.businessId);
  if (!business) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Booking not found');
  return { row, status, business };
}

export async function getMyBooking(
  db: Knex,
  features: FeatureService,
  link: ManageLink,
  now = new Date(),
): Promise<MyBookingResponse> {
  const { row, status, business } = await findByLink(db, link);
  return toResponse(row, status, business, await getEffectiveFeatures(features, business), now);
}

/**
 * The customer cancels. Allowed until the cut-off; the time is free for others at once.
 * They get a message confirming it, as a record.
 */
export async function cancelMyBooking(
  db: Knex,
  features: FeatureService,
  messaging: MessagingService,
  link: ManageLink,
  now = new Date(),
): Promise<MyBookingResponse> {
  const { row, business } = await findByLink(db, link);
  assertBeforeCutoff(row, now);
  await cancelAppointment(db, {
    businessId: business.id,
    appointmentId: row.id,
    changedBy: { actor: 'customer' },
    now,
  });
  await messaging.queueChangeNotice({
    businessId: business.id,
    appointmentId: row.id,
    kind: 'booking_cancelled',
  });
  return getMyBooking(db, features, link, now);
}

/**
 * The customer moves to another free time, with the same rules as booking (an hour's notice).
 * They get a message with the new time.
 */
export async function rescheduleMyBooking(
  db: Knex,
  features: FeatureService,
  messaging: MessagingService,
  link: ManageLink,
  startsAt: string,
  now = new Date(),
): Promise<MyBookingResponse> {
  const { row, business } = await findByLink(db, link);
  assertBeforeCutoff(row, now);
  await rescheduleAppointment(db, {
    businessId: business.id,
    appointmentId: row.id,
    startsAt: new Date(startsAt),
    changedBy: { actor: 'customer' },
    now,
  });
  await messaging.queueChangeNotice({
    businessId: business.id,
    appointmentId: row.id,
    kind: 'booking_moved',
  });
  return getMyBooking(db, features, link, now);
}

/** Free times to move to: like the booking page, but the booking's own time counts as free. */
export async function getMyBookingSlots(
  db: Knex,
  link: ManageLink,
  query: { from?: string; days: number },
  now = new Date(),
): Promise<SlotsResponse> {
  const { row, business } = await findByLink(db, link);
  const { days } = await getSlots(db, {
    businessId: business.id,
    serviceId: row.serviceId,
    fromDate: query.from ?? localDateOf(now, business.timezone),
    days: query.days,
    excludeAppointmentId: row.id,
    allowInactiveService: true,
    now,
  });

  return {
    timezone: business.timezone,
    days: days.map((day) => ({
      date: day.date,
      isClosed: day.isClosed,
      slots: day.slots.map((slot) => ({
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
        isAvailable: slot.isAvailable,
      })),
    })),
  };
}

/** The last moment the customer can change the booking themselves. */
export function changeDeadline(startsAt: Date): Date {
  return addMinutes(startsAt, -CUSTOMER_CHANGE_CUTOFF_MINUTES);
}

function assertBeforeCutoff(row: { startsAt: Date }, now: Date) {
  if (now >= changeDeadline(row.startsAt)) {
    throw new AppError(
      409,
      ErrorCodes.CHANGE_TOO_LATE,
      `Bookings can be changed online until ${CUSTOMER_CHANGE_CUTOFF_MINUTES / 60} hours before. Please call the business.`,
    );
  }
}

function toResponse(
  row: MyBookingRow,
  status: AppointmentStatus,
  business: BusinessRow,
  enabled: Set<string>,
  now: Date,
): MyBookingResponse {
  const deadline = status === 'confirmed' ? changeDeadline(row.startsAt) : null;

  return {
    business: {
      slug: business.slug,
      name: business.name,
      logoUrl: business.logoUrl,
      address: business.address,
      phone: business.phone,
      timezone: business.timezone,
    },
    features: CUSTOMER_FACING_FEATURES.filter((key) => enabled.has(key)),
    booking: {
      refCode: row.refCode,
      status,
      startsAt: row.startsAt.toISOString(),
      endsAt: row.endsAt.toISOString(),
      service: {
        id: row.serviceId,
        name: row.serviceName,
        description: row.serviceDescription,
        durationMinutes: row.durationMinutes,
        price: { amountMinor: row.priceMinor, currency: row.currency },
      },
      customerName: row.customerName,
      phone: row.customerPhone,
      reminderChannels: row.reminderChannels,
      notes: row.notes,
    },
    changeableUntil: deadline && now < deadline ? deadline.toISOString() : null,
    canChange: deadline !== null && now < deadline,
  };
}

function isOwnerVisible(status: string): status is AppointmentStatus {
  return (APPOINTMENT_STATUSES as readonly string[]).includes(status);
}

/** Compares hashes in constant time, so response times don't reveal how much of a token matched. */
function tokenMatches(token: string, storedHash: string): boolean {
  const given = Buffer.from(hashToken(token), 'hex');
  const stored = Buffer.from(storedHash, 'hex');
  return given.length === stored.length && timingSafeEqual(given, stored);
}

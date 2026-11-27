import { ErrorCodes, normalizePhone } from '@appt/shared';
import { isPgError, PG_EXCLUSION_VIOLATION, type Knex } from '../../db/knex.js';
import type { Actor, AppointmentStatus, ReminderChannel } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import { generateRefCode } from '../../utils/ref-code.js';
import { addMinutes } from '../../utils/time.js';
import { generateToken, hashToken } from '../../utils/tokens.js';
import { upsertCustomer } from '../customers/customers.repository.js';
import { assertSlotBookable } from '../slots/slots.service.js';
import {
  cancelScheduledReminders,
  expireStaleHolds,
  findAppointmentForUpdate,
  insertAppointmentEvent,
  insertHold,
  isRefCodeTaken,
  updateAppointment,
  type Appointment,
} from './bookings.repository.js';

/** How long a customer has to finish booking after choosing a time. */
export const HOLD_MINUTES = 10;

/**
 * Who is making a change. Customers act through the booking app, owners
 * through the dashboard, the system through background jobs.
 */
export type ChangedBy = { actor: Actor; userId?: string | null };

export type Hold = { holdId: string; startsAt: Date; endsAt: Date; expiresAt: Date };

/**
 * Reserves a slot for HOLD_MINUTES while the customer enters their details.
 * Two customers choosing the same time: the first gets the hold, the second SLOT_TAKEN.
 */
export async function createHold(
  db: Knex,
  input: { businessId: string; serviceId: string; startsAt: Date; now?: Date },
): Promise<Hold> {
  const now = input.now ?? new Date();

  return db.transaction(async (trx) => {
    // Free up slots whose holds ran out, so they can be taken again right away.
    await expireStaleHolds(trx, now, input.businessId);

    const { service, slot } = await assertSlotBookable(trx, { ...input, now });
    const expiresAt = addMinutes(now, HOLD_MINUTES);

    const holdId = await withSlotTakenError(() =>
      insertHold(trx, {
        businessId: input.businessId,
        serviceId: service.id,
        range: slot,
        holdExpiresAt: expiresAt,
        priceMinor: service.priceMinor,
        currency: service.currency,
      }),
    );
    await insertAppointmentEvent(trx, {
      appointmentId: holdId,
      businessId: input.businessId,
      type: 'held',
      actor: 'customer',
    });

    return { holdId, startsAt: slot.startsAt, endsAt: slot.endsAt, expiresAt };
  });
}

export type ConfirmInput = {
  businessId: string;
  holdId: string;
  customer: { name: string; phone: string };
  reminderChannels: ReminderChannel[];
  notes?: string | null;
  now?: Date;
};

export type ConfirmedBooking = {
  appointmentId: string;
  refCode: string;
  /** Secret for the customer's manage-booking link. Returned once; only its hash is stored. */
  manageToken: string;
  startsAt: Date;
  endsAt: Date;
  /** As stored: +923001234567 */
  phone: string;
};

/** Turns a hold into a confirmed appointment with a booking reference. */
export async function confirmHold(db: Knex, input: ConfirmInput): Promise<ConfirmedBooking> {
  const now = input.now ?? new Date();
  const phone = normalizePhone(input.customer.phone);
  if (!phone) throw new AppError(400, ErrorCodes.VALIDATION, 'Phone number is not valid');
  const name = input.customer.name.trim();
  if (!name) throw new AppError(400, ErrorCodes.VALIDATION, 'Name is required');

  return db.transaction(async (trx) => {
    const hold = await findAppointmentForUpdate(trx, input.businessId, input.holdId);
    if (!hold) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Booking not found');
    assertHoldStillValid(hold, now);

    const customerId = await upsertCustomer(trx, input.businessId, { name, phone });
    const refCode = await generateUniqueRefCode(trx);
    const manageToken = generateToken();

    await updateAppointment(trx, hold.id, {
      status: 'confirmed',
      customerId,
      refCode,
      manageTokenHash: hashToken(manageToken),
      reminderChannels: [...new Set(input.reminderChannels)],
      notes: input.notes?.trim() || null,
      holdExpiresAt: null,
      confirmedAt: now,
    });
    await insertAppointmentEvent(trx, {
      appointmentId: hold.id,
      businessId: input.businessId,
      type: 'confirmed',
      actor: 'customer',
    });

    return {
      appointmentId: hold.id,
      refCode,
      manageToken,
      startsAt: hold.startsAt,
      endsAt: hold.endsAt,
      phone,
    };
  });
}

/**
 * Lets go of a hold before it runs out, e.g. when the customer goes back and
 * picks another time, so others can book it straight away. Safe to call twice.
 */
export async function releaseHold(
  db: Knex,
  input: { businessId: string; holdId: string },
): Promise<void> {
  await db.transaction(async (trx) => {
    const hold = await findAppointmentForUpdate(trx, input.businessId, input.holdId);
    if (!hold) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Booking not found');
    if (hold.status !== 'held') return;

    await updateAppointment(trx, hold.id, { status: 'expired' });
    await insertAppointmentEvent(trx, {
      appointmentId: hold.id,
      businessId: input.businessId,
      type: 'expired',
      actor: 'customer',
      data: { reason: 'released' },
    });
  });
}

/**
 * Status changes allowed after confirming. Owners can correct completed ↔ no-show;
 * cancelled is final.
 */
const ALLOWED_STATUS_CHANGES: Partial<Record<AppointmentStatus, AppointmentStatus[]>> = {
  confirmed: ['cancelled', 'completed', 'no_show'],
  completed: ['no_show'],
  no_show: ['completed'],
};

export type StatusChangeInput = {
  businessId: string;
  appointmentId: string;
  status: 'cancelled' | 'completed' | 'no_show';
  changedBy: ChangedBy;
  reason?: string | null;
  now?: Date;
};

export async function changeAppointmentStatus(db: Knex, input: StatusChangeInput): Promise<void> {
  const now = input.now ?? new Date();

  await db.transaction(async (trx) => {
    const appointment = await findAppointmentForUpdate(trx, input.businessId, input.appointmentId);
    if (!appointment) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Appointment not found');

    if (!ALLOWED_STATUS_CHANGES[appointment.status]?.includes(input.status)) {
      throw new AppError(
        409,
        ErrorCodes.INVALID_STATUS_CHANGE,
        `A ${appointment.status} appointment can't be changed to ${input.status}`,
      );
    }
    // Only cancelling makes sense before the appointment has started.
    if (input.status !== 'cancelled' && now < appointment.startsAt) {
      throw new AppError(
        409,
        ErrorCodes.INVALID_STATUS_CHANGE,
        `An appointment can't be marked ${input.status} before it starts`,
      );
    }

    const isCancelling = input.status === 'cancelled';
    await updateAppointment(trx, appointment.id, {
      status: input.status,
      ...(isCancelling ? { cancelledAt: now, cancelReason: input.reason?.trim() || null } : {}),
    });
    if (isCancelling) await cancelScheduledReminders(trx, appointment.id);

    await insertAppointmentEvent(trx, {
      appointmentId: appointment.id,
      businessId: input.businessId,
      type: input.status,
      actor: input.changedBy.actor,
      actorUserId: input.changedBy.userId,
      data: input.reason ? { reason: input.reason } : undefined,
    });
  });
}

export async function cancelAppointment(
  db: Knex,
  input: Omit<StatusChangeInput, 'status'>,
): Promise<void> {
  await changeAppointmentStatus(db, { ...input, status: 'cancelled' });
}

/** Moves a confirmed appointment to another free slot. */
export async function rescheduleAppointment(
  db: Knex,
  input: {
    businessId: string;
    appointmentId: string;
    startsAt: Date;
    changedBy: ChangedBy;
    now?: Date;
  },
): Promise<{ startsAt: Date; endsAt: Date }> {
  const now = input.now ?? new Date();

  return db.transaction(async (trx) => {
    const appointment = await findAppointmentForUpdate(trx, input.businessId, input.appointmentId);
    if (!appointment) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Appointment not found');
    if (appointment.status !== 'confirmed') {
      throw new AppError(
        409,
        ErrorCodes.INVALID_STATUS_CHANGE,
        `A ${appointment.status} appointment can't be rescheduled`,
      );
    }

    await expireStaleHolds(trx, now, input.businessId);
    const { slot } = await assertSlotBookable(trx, {
      businessId: input.businessId,
      serviceId: appointment.serviceId,
      startsAt: input.startsAt,
      excludeAppointmentId: appointment.id,
      now,
    });

    await withSlotTakenError(() => updateAppointment(trx, appointment.id, { range: slot }));
    await insertAppointmentEvent(trx, {
      appointmentId: appointment.id,
      businessId: input.businessId,
      type: 'rescheduled',
      actor: input.changedBy.actor,
      actorUserId: input.changedBy.userId,
      data: {
        from: appointment.startsAt.toISOString(),
        to: slot.startsAt.toISOString(),
      },
    });
    // Reminders move with the appointment once reminder scheduling exists (phase B5).

    return { startsAt: slot.startsAt, endsAt: slot.endsAt };
  });
}

function assertHoldStillValid(hold: Appointment, now: Date): void {
  const isExpired =
    hold.status === 'expired' ||
    (hold.status === 'held' && hold.holdExpiresAt !== null && hold.holdExpiresAt <= now);

  if (isExpired) {
    throw new AppError(
      409,
      ErrorCodes.HOLD_EXPIRED,
      'The time was held for 10 minutes and has been released',
    );
  }
  if (hold.status !== 'held') {
    throw new AppError(
      409,
      ErrorCodes.INVALID_STATUS_CHANGE,
      `This booking is already ${hold.status}`,
    );
  }
}

/** The database's no_overlap constraint is the final guard against double-booking. */
async function withSlotTakenError<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (err) {
    if (isPgError(err, PG_EXCLUSION_VIOLATION)) {
      throw new AppError(409, ErrorCodes.SLOT_TAKEN, 'This time has just been booked');
    }
    throw err;
  }
}

async function generateUniqueRefCode(db: Knex): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const refCode = generateRefCode();
    if (!(await isRefCodeTaken(db, refCode))) return refCode;
  }
  throw new Error('Could not generate a unique booking reference');
}

import {
  ErrorCodes,
  REMINDER_CHANNEL_FEATURES,
  type AppointmentDetail,
  type AppointmentsResponse,
  type CustomerLanguage,
  type OwnerAppointment,
  type OwnerSlotsResponse,
  type StatusChangeTarget,
} from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { BusinessRow, ReminderChannel } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import { addDays, localDateOf, localTimeToUtc, type LocalDate } from '../../utils/time.js';
import {
  changeAppointmentStatus,
  createManualBooking,
  rescheduleAppointment,
  type ChangedBy,
} from '../bookings/bookings.service.js';
import type { FeatureService } from '../features/features.service.js';
import type { MessagingService } from '../messaging/messaging.service.js';
import { OWNER_MIN_NOTICE_MINUTES, getSlots } from '../slots/slots.service.js';
import {
  findAppointmentHistory,
  findAppointmentsInRange,
  findBookedAppointment,
  findReminderStatuses,
  type AppointmentListRow,
} from './appointments.repository.js';

/** The day's appointments, in the business's time zone. Today unless a date is given. */
export async function listAppointments(
  db: Knex,
  business: BusinessRow,
  date?: LocalDate,
): Promise<AppointmentsResponse> {
  const day = date ?? localDateOf(new Date(), business.timezone);
  const rows = await findAppointmentsInRange(db, business.id, localDayRange(day, business));
  return {
    date: day,
    timezone: business.timezone,
    appointments: await withReminders(db, rows),
  };
}

export async function getAppointment(
  db: Knex,
  business: BusinessRow,
  appointmentId: string,
): Promise<AppointmentDetail> {
  const row = await findBookedAppointment(db, business.id, appointmentId);
  if (!row) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Appointment not found');
  const [appointment] = await withReminders(db, [row]);
  const history = await findAppointmentHistory(db, business.id, appointmentId);

  return {
    ...appointment!,
    timezone: business.timezone,
    bookedAt: row.confirmedAt?.toISOString() ?? null,
    history: history.map((event) => ({
      type: event.type,
      actor: event.actor,
      actorName: event.actorName,
      at: event.createdAt.toISOString(),
      data: event.data,
    })),
  };
}

/** Cancel, completed or no-show. The customer is told about a cancellation. */
export async function changeStatus(
  db: Knex,
  messaging: MessagingService,
  business: BusinessRow,
  input: {
    appointmentId: string;
    status: StatusChangeTarget;
    reason: string | null;
    changedBy: ChangedBy;
  },
): Promise<AppointmentDetail> {
  await assertBooked(db, business, input.appointmentId);
  await changeAppointmentStatus(db, { businessId: business.id, ...input });
  if (input.status === 'cancelled') {
    await messaging.queueChangeNotice({
      businessId: business.id,
      appointmentId: input.appointmentId,
      kind: 'booking_cancelled',
    });
  }
  return getAppointment(db, business, input.appointmentId);
}

/** Moves the appointment; the customer gets a message with the new time. */
export async function reschedule(
  db: Knex,
  messaging: MessagingService,
  business: BusinessRow,
  input: { appointmentId: string; startsAt: string; changedBy: ChangedBy },
): Promise<AppointmentDetail> {
  await assertBooked(db, business, input.appointmentId);
  await rescheduleAppointment(db, {
    businessId: business.id,
    appointmentId: input.appointmentId,
    startsAt: new Date(input.startsAt),
    changedBy: input.changedBy,
  });
  await messaging.queueChangeNotice({
    businessId: business.id,
    appointmentId: input.appointmentId,
    kind: 'booking_moved',
  });
  return getAppointment(db, business, input.appointmentId);
}

/**
 * A booking by phone or for a walk-in. Reminder channels must be switched on
 * for the business, as in the booking app. The customer gets the same
 * confirmation message, with their manage link.
 */
export async function bookManually(
  db: Knex,
  features: FeatureService,
  messaging: MessagingService,
  business: BusinessRow,
  input: {
    serviceId: string;
    startsAt: string;
    name: string;
    phone: string;
    reminderChannels: ReminderChannel[];
    /** The business's message language unless given. */
    language?: CustomerLanguage;
    notes: string | null;
    changedBy: ChangedBy;
  },
): Promise<AppointmentDetail> {
  for (const channel of input.reminderChannels) {
    await features.assertFeatureEnabled(business.id, REMINDER_CHANNEL_FEATURES[channel]);
  }
  const { appointmentId, manageToken } = await createManualBooking(db, {
    businessId: business.id,
    serviceId: input.serviceId,
    startsAt: new Date(input.startsAt),
    customer: { name: input.name, phone: input.phone },
    reminderChannels: input.reminderChannels,
    language: input.language ?? business.messageLanguage,
    notes: input.notes,
    changedBy: input.changedBy,
  });
  await messaging.queueConfirmation({ businessId: business.id, appointmentId, manageToken });
  return getAppointment(db, business, appointmentId);
}

/**
 * One day's slots for the owner: from now on (no one-hour notice), with taken
 * times marked. When rescheduling, the appointment's own time counts as free.
 */
export async function getOwnerSlots(
  db: Knex,
  business: BusinessRow,
  query: { serviceId: string; date: LocalDate; appointmentId?: string },
): Promise<OwnerSlotsResponse> {
  if (query.appointmentId) await assertBooked(db, business, query.appointmentId);
  const { days } = await getSlots(db, {
    businessId: business.id,
    serviceId: query.serviceId,
    fromDate: query.date,
    days: 1,
    minNoticeMinutes: OWNER_MIN_NOTICE_MINUTES,
    excludeAppointmentId: query.appointmentId,
    allowInactiveService: Boolean(query.appointmentId),
  });
  const day = days[0]!;

  return {
    timezone: business.timezone,
    day: {
      date: day.date,
      isClosed: day.isClosed,
      slots: day.slots.map((slot) => ({
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
        isAvailable: slot.isAvailable,
      })),
    },
  };
}

/** Rows with each chosen channel's reminder status (null until reminders are scheduled). */
export async function withReminders(
  db: Knex,
  rows: AppointmentListRow[],
): Promise<OwnerAppointment[]> {
  const reminders = await findReminderStatuses(
    db,
    rows.map((row) => row.id),
  );

  return rows.map((row) => ({
    id: row.id,
    refCode: row.refCode,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    status: row.status,
    service: { id: row.serviceId, name: row.serviceName },
    customer: { id: row.customerId, name: row.customerName, phone: row.customerPhone },
    price: { amountMinor: row.priceMinor, currency: row.currency },
    notes: row.notes,
    cancelReason: row.cancelReason,
    reminders: row.reminderChannels.map((channel) => ({
      channel,
      status:
        reminders.find((r) => r.appointmentId === row.id && r.channel === channel)?.status ?? null,
    })),
  }));
}

/** Holds and expired holds are never shown to the owner, so they're "not found" here too. */
async function assertBooked(db: Knex, business: BusinessRow, appointmentId: string) {
  const row = await findBookedAppointment(db, business.id, appointmentId);
  if (!row) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Appointment not found');
}

function localDayRange(date: LocalDate, business: BusinessRow) {
  return {
    startsAt: localTimeToUtc(date, 0, business.timezone),
    endsAt: localTimeToUtc(addDays(date, 1), 0, business.timezone),
  };
}

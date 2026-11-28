import { APPOINTMENT_STATUSES } from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type {
  Actor,
  AppointmentEventType,
  AppointmentStatus,
  ReminderChannel,
  ReminderStatus,
} from '../../db/tables.js';
import type { TimeRange } from '../slots/slot-engine.js';

/** An appointment as the dashboard lists it, with its service and customer. */
export type AppointmentListRow = {
  id: string;
  refCode: string;
  startsAt: Date;
  endsAt: Date;
  status: Exclude<AppointmentStatus, 'held' | 'expired'>;
  serviceId: string;
  serviceName: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  priceMinor: number;
  currency: string;
  notes: string | null;
  cancelReason: string | null;
  reminderChannels: ReminderChannel[];
  confirmedAt: Date | null;
};

/** Booked appointments only: holds and expired holds aren't the owner's business. */
function selectBooked(db: Knex, businessId: string) {
  return db('appointments as a')
    .join('services as s', 's.id', 'a.serviceId')
    .join('customers as c', 'c.id', 'a.customerId')
    .where('a.businessId', businessId)
    .whereIn('a.status', APPOINTMENT_STATUSES)
    .select(
      'a.id',
      'a.refCode',
      db.raw('lower(a.during) as starts_at'),
      db.raw('upper(a.during) as ends_at'),
      'a.status',
      'a.serviceId',
      's.name as serviceName',
      'a.customerId',
      'c.name as customerName',
      'c.phone as customerPhone',
      'a.priceMinor',
      'a.currency',
      'a.notes',
      'a.cancelReason',
      'a.reminderChannels',
      'a.confirmedAt',
    );
}

/** Appointments overlapping a range (e.g. one local day), earliest first. */
export async function findAppointmentsInRange(
  db: Knex,
  businessId: string,
  range: TimeRange,
): Promise<AppointmentListRow[]> {
  return selectBooked(db, businessId)
    .andWhereRaw("a.during && tstzrange(?, ?, '[)')", [range.startsAt, range.endsAt])
    .orderByRaw('lower(a.during), a.created_at') as unknown as Promise<AppointmentListRow[]>;
}

export async function findBookedAppointment(
  db: Knex,
  businessId: string,
  appointmentId: string,
): Promise<AppointmentListRow | undefined> {
  return selectBooked(db, businessId).andWhere('a.id', appointmentId).first() as unknown as Promise<
    AppointmentListRow | undefined
  >;
}

/** A customer's appointments, newest first. */
export async function findCustomerAppointments(
  db: Knex,
  businessId: string,
  customerId: string,
): Promise<AppointmentListRow[]> {
  return selectBooked(db, businessId)
    .andWhere('a.customerId', customerId)
    .orderByRaw('lower(a.during) DESC') as unknown as Promise<AppointmentListRow[]>;
}

export type ReminderStatusRow = {
  appointmentId: string;
  channel: ReminderChannel;
  status: ReminderStatus;
};

export async function findReminderStatuses(
  db: Knex,
  appointmentIds: string[],
): Promise<ReminderStatusRow[]> {
  if (appointmentIds.length === 0) return [];
  return db('reminders')
    .whereIn('appointmentId', appointmentIds)
    .select('appointmentId', 'channel', 'status');
}

export type HistoryRow = {
  type: AppointmentEventType;
  actor: Actor;
  actorName: string | null;
  data: Record<string, unknown> | null;
  createdAt: Date;
};

/** What happened to an appointment, oldest first, with the owner's name for their changes. */
export async function findAppointmentHistory(
  db: Knex,
  businessId: string,
  appointmentId: string,
): Promise<HistoryRow[]> {
  return db('appointment_events as e')
    .leftJoin('users as u', 'u.id', 'e.actorUserId')
    .where({ 'e.appointmentId': appointmentId, 'e.businessId': businessId })
    .select('e.type', 'e.actor', 'u.name as actorName', 'e.data', 'e.createdAt')
    .orderBy([
      { column: 'e.createdAt', order: 'asc' },
      { column: 'e.id', order: 'asc' },
    ]) as unknown as Promise<HistoryRow[]>;
}

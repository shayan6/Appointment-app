import type { Knex } from '../../db/knex.js';
import type { AppointmentStatus, ReminderChannel, ReminderRow } from '../../db/tables.js';

/** Replaces an appointment's reminders, e.g. after it moved to another time. */
export async function replaceReminders(
  trx: Knex.Transaction,
  appointment: { appointmentId: string; businessId: string },
  reminders: { channel: ReminderChannel; sendAt: Date }[],
): Promise<void> {
  await trx('reminders').where({ appointmentId: appointment.appointmentId }).delete();
  if (reminders.length === 0) return;
  await trx('reminders').insert(
    reminders.map((reminder) => ({
      appointmentId: appointment.appointmentId,
      businessId: appointment.businessId,
      channel: reminder.channel,
      sendAt: reminder.sendAt,
    })),
  );
}

/** A reminder that is due, with what the sender needs to know about its appointment. */
export type DueReminder = ReminderRow & {
  startsAt: Date;
  appointmentStatus: AppointmentStatus;
};

/**
 * The next reminder that is due, locked until the transaction ends. A reminder
 * another sender has locked is skipped (SKIP LOCKED), so two senders running at
 * once never send the same reminder twice, and never wait on each other.
 */
export async function claimDueReminder(
  trx: Knex.Transaction,
  now: Date,
): Promise<DueReminder | undefined> {
  return trx('reminders as r')
    .join('appointments as a', 'a.id', 'r.appointmentId')
    .where('r.status', 'scheduled')
    .andWhere('r.sendAt', '<=', now)
    .orderBy('r.sendAt')
    .forUpdate('r')
    .skipLocked()
    .first(
      'r.*',
      trx.raw('lower(a.during) as starts_at'),
      'a.status as appointmentStatus',
    ) as unknown as Promise<DueReminder | undefined>;
}

export async function updateReminder(
  trx: Knex.Transaction,
  reminderId: string,
  changes: Partial<
    Pick<
      ReminderRow,
      'status' | 'attempts' | 'sendAt' | 'lastError' | 'providerMessageId' | 'sentAt'
    >
  >,
): Promise<void> {
  await trx('reminders')
    .where({ id: reminderId })
    .update({ ...changes, updatedAt: trx.fn.now() as unknown as Date });
}

/** Reminders still waiting for their first try, with their appointment's time. */
export async function findWaitingReminders(
  trx: Knex.Transaction,
  businessId: string,
): Promise<{ id: string; startsAt: Date }[]> {
  return trx('reminders as r')
    .join('appointments as a', 'a.id', 'r.appointmentId')
    .where({ 'r.businessId': businessId, 'r.status': 'scheduled', 'r.attempts': 0 })
    .select('r.id', trx.raw('lower(a.during) as starts_at')) as unknown as Promise<
    { id: string; startsAt: Date }[]
  >;
}

/** A reminder as the dashboard lists it, with its appointment. */
export type DayReminderRow = Pick<
  ReminderRow,
  'id' | 'channel' | 'status' | 'sendAt' | 'sentAt' | 'attempts' | 'lastError'
> & {
  appointmentId: string;
  refCode: string;
  startsAt: Date;
  appointmentStatus: AppointmentStatus;
  serviceName: string;
  customerName: string;
  customerPhone: string;
};

function selectDayReminders(db: Knex, businessId: string) {
  return db('reminders as r')
    .join('appointments as a', 'a.id', 'r.appointmentId')
    .join('services as s', 's.id', 'a.serviceId')
    .join('customers as c', 'c.id', 'a.customerId')
    .where('r.businessId', businessId)
    .select(
      'r.id',
      'r.channel',
      'r.status',
      'r.sendAt',
      'r.sentAt',
      'r.attempts',
      'r.lastError',
      'a.id as appointmentId',
      'a.refCode',
      db.raw('lower(a.during) as starts_at'),
      'a.status as appointmentStatus',
      's.name as serviceName',
      'c.name as customerName',
      'c.phone as customerPhone',
    );
}

/** The reminders for appointments starting in the range, in appointment order. */
export async function findRemindersForAppointmentsIn(
  db: Knex,
  businessId: string,
  range: { startsAt: Date; endsAt: Date },
): Promise<DayReminderRow[]> {
  return selectDayReminders(db, businessId)
    .whereRaw('lower(a.during) >= ? AND lower(a.during) < ?', [range.startsAt, range.endsAt])
    .orderByRaw('lower(a.during), r.channel DESC') as unknown as Promise<DayReminderRow[]>;
}

export async function findDayReminder(
  db: Knex,
  businessId: string,
  reminderId: string,
): Promise<DayReminderRow | undefined> {
  return selectDayReminders(db, businessId).where('r.id', reminderId).first() as unknown as Promise<
    DayReminderRow | undefined
  >;
}

/** One of the business's reminders, locked, with what retrying it needs to check. */
export async function findReminderForUpdate(
  trx: Knex.Transaction,
  businessId: string,
  reminderId: string,
): Promise<DueReminder | undefined> {
  return trx('reminders as r')
    .join('appointments as a', 'a.id', 'r.appointmentId')
    .where({ 'r.id': reminderId, 'r.businessId': businessId })
    .forUpdate('r')
    .first(
      'r.*',
      trx.raw('lower(a.during) as starts_at'),
      'a.status as appointmentStatus',
    ) as unknown as Promise<DueReminder | undefined>;
}

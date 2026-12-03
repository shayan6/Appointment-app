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

import type { CustomerLanguage } from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { MessageRow, ReminderChannel } from '../../db/tables.js';

/** What a message about a booking needs to know, read fresh when it's queued. */
export type BookingForMessage = {
  businessName: string;
  timezone: string;
  serviceName: string;
  startsAt: Date;
  refCode: string;
  phone: string;
  language: CustomerLanguage;
  /** The channels the customer chose. */
  reminderChannels: ReminderChannel[];
  /** The channels the owner offers (within the platform's flags). */
  businessReminderChannels: ReminderChannel[];
};

export async function findBookingForMessage(
  db: Knex,
  businessId: string,
  appointmentId: string,
): Promise<BookingForMessage | undefined> {
  return db('appointments as a')
    .join('businesses as b', 'b.id', 'a.businessId')
    .join('services as s', 's.id', 'a.serviceId')
    .join('customers as c', 'c.id', 'a.customerId')
    .where({ 'a.id': appointmentId, 'a.businessId': businessId })
    .whereNotNull('a.refCode')
    .select(
      'b.name as businessName',
      'b.timezone',
      's.name as serviceName',
      db.raw('lower(a.during) as starts_at'),
      'a.refCode',
      'c.phone',
      'a.language',
      'a.reminderChannels',
      'b.reminderChannels as businessReminderChannels',
    )
    .first() as unknown as Promise<BookingForMessage | undefined>;
}

export async function insertMessage(
  db: Knex,
  message: Pick<
    MessageRow,
    'businessId' | 'appointmentId' | 'kind' | 'channel' | 'toPhone' | 'language' | 'body' | 'params'
  >,
): Promise<void> {
  await db('messages').insert({
    ...message,
    // jsonb: pg would send a JS array as a Postgres array, so pass it as JSON text.
    params: JSON.stringify(message.params) as unknown as string[],
  });
}

/**
 * The next message that is due, locked until the transaction ends. A message
 * another sender has locked is skipped (SKIP LOCKED), so two senders running at
 * once never send the same message twice.
 */
export async function claimDueMessage(
  trx: Knex.Transaction,
  now: Date,
): Promise<MessageRow | undefined> {
  return trx('messages')
    .where({ status: 'pending' })
    .andWhere('nextAttemptAt', '<=', now)
    .orderBy('nextAttemptAt')
    .forUpdate()
    .skipLocked()
    .first();
}

export async function updateMessage(
  trx: Knex.Transaction,
  messageId: string,
  changes: Partial<
    Pick<
      MessageRow,
      'status' | 'attempts' | 'nextAttemptAt' | 'lastError' | 'providerMessageId' | 'sentAt'
    >
  >,
): Promise<void> {
  await trx('messages')
    .where({ id: messageId })
    .update({ ...changes, updatedAt: trx.fn.now() as unknown as Date });
}

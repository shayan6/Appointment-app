import type { Knex } from '../../db/knex.js';
import type { AppointmentStatus, ReminderChannel } from '../../db/tables.js';

/** A booking found by its reference, with what the customer's page shows. */
export type MyBookingRow = {
  id: string;
  businessId: string;
  refCode: string;
  manageTokenHash: string | null;
  status: AppointmentStatus;
  startsAt: Date;
  endsAt: Date;
  serviceId: string;
  serviceName: string;
  serviceDescription: string | null;
  durationMinutes: number;
  priceMinor: number;
  currency: string;
  customerName: string;
  customerPhone: string;
  reminderChannels: ReminderChannel[];
  notes: string | null;
};

export async function findBookingByRefCode(
  db: Knex,
  refCode: string,
): Promise<MyBookingRow | undefined> {
  return db('appointments as a')
    .join('services as s', 's.id', 'a.serviceId')
    .join('customers as c', 'c.id', 'a.customerId')
    .where('a.refCode', refCode)
    .select(
      'a.id',
      'a.businessId',
      'a.refCode',
      'a.manageTokenHash',
      'a.status',
      db.raw('lower(a.during) as starts_at'),
      db.raw('upper(a.during) as ends_at'),
      'a.serviceId',
      's.name as serviceName',
      's.description as serviceDescription',
      db.raw(
        '(extract(epoch from upper(a.during) - lower(a.during)) / 60)::int as duration_minutes',
      ),
      'a.priceMinor',
      'a.currency',
      'c.name as customerName',
      'c.phone as customerPhone',
      'a.reminderChannels',
      'a.notes',
    )
    .first() as unknown as Promise<MyBookingRow | undefined>;
}

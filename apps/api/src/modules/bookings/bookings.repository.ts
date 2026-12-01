import type { Knex } from '../../db/knex.js';
import type {
  Actor,
  AppointmentEventType,
  AppointmentRow,
  AppointmentStatus,
} from '../../db/tables.js';
import type { TimeRange } from '../slots/slot-engine.js';

/** An appointment with its time range read as two Dates. */
export type Appointment = Omit<AppointmentRow, 'during'> & TimeRange;

function selectAppointment(db: Knex) {
  return db('appointments').select(
    'appointments.*',
    db.raw('lower(during) AS starts_at'),
    db.raw('upper(during) AS ends_at'),
  );
}

function rangeSql(db: Knex, range: TimeRange) {
  return db.raw("tstzrange(?, ?, '[)')", [range.startsAt, range.endsAt]);
}

/** Locks the appointment row until the transaction ends, so concurrent changes queue up. */
export async function findAppointmentForUpdate(
  trx: Knex.Transaction,
  businessId: string,
  appointmentId: string,
): Promise<Appointment | undefined> {
  return selectAppointment(trx)
    .where({ id: appointmentId, businessId })
    .forUpdate()
    .first() as unknown as Promise<Appointment | undefined>;
}

export async function insertHold(
  trx: Knex.Transaction,
  hold: {
    businessId: string;
    serviceId: string;
    range: TimeRange;
    holdExpiresAt: Date;
    priceMinor: number;
    currency: string;
  },
): Promise<string> {
  const [row] = await trx('appointments')
    .insert({
      businessId: hold.businessId,
      serviceId: hold.serviceId,
      during: rangeSql(trx, hold.range) as unknown as string,
      status: 'held',
      holdExpiresAt: hold.holdExpiresAt,
      priceMinor: hold.priceMinor,
      currency: hold.currency,
    })
    .returning('id');
  if (!row) throw new Error('Hold insert returned no row');
  return row.id;
}

/** A booking the owner made directly (no hold first). */
export async function insertConfirmedAppointment(
  trx: Knex.Transaction,
  appointment: {
    businessId: string;
    serviceId: string;
    customerId: string;
    range: TimeRange;
    refCode: string;
    manageTokenHash: string;
    priceMinor: number;
    currency: string;
    reminderChannels: AppointmentRow['reminderChannels'];
    language: AppointmentRow['language'];
    notes: string | null;
    confirmedAt: Date;
  },
): Promise<string> {
  const { range, ...columns } = appointment;
  const [row] = await trx('appointments')
    .insert({
      ...columns,
      during: rangeSql(trx, range) as unknown as string,
      status: 'confirmed',
    })
    .returning('id');
  if (!row) throw new Error('Appointment insert returned no row');
  return row.id;
}

export async function updateAppointment(
  trx: Knex.Transaction,
  appointmentId: string,
  changes: Partial<Omit<AppointmentRow, 'during'>> & { range?: TimeRange },
): Promise<void> {
  const { range, ...columns } = changes;
  await trx('appointments')
    .where({ id: appointmentId })
    .update({
      ...columns,
      ...(range ? { during: rangeSql(trx, range) as unknown as string } : {}),
      updatedAt: trx.fn.now() as unknown as Date,
    });
}

export async function insertAppointmentEvent(
  db: Knex,
  event: {
    appointmentId: string;
    businessId: string;
    type: AppointmentEventType;
    actor: Actor;
    actorUserId?: string | null;
    data?: Record<string, unknown>;
  },
): Promise<void> {
  await db('appointment_events').insert({
    appointmentId: event.appointmentId,
    businessId: event.businessId,
    type: event.type,
    actor: event.actor,
    actorUserId: event.actorUserId ?? null,
    data: event.data ?? null,
  });
}

export async function isRefCodeTaken(db: Knex, refCode: string): Promise<boolean> {
  return Boolean(await db('appointments').where({ refCode }).first('id'));
}

/**
 * Marks holds whose 10 minutes have run out as expired, and records why.
 * Pass a businessId to limit it to one business (done before every new hold).
 *
 * Rows another transaction is already expiring are skipped (SKIP LOCKED), so
 * simultaneous bookings never wait on each other here or deadlock.
 */
export async function expireStaleHolds(
  db: Knex,
  now: Date,
  businessId?: string,
): Promise<{ id: string; businessId: string }[]> {
  const stale = db('appointments')
    .select('id')
    .where({ status: 'held' })
    .andWhere('holdExpiresAt', '<=', now)
    .forUpdate()
    .skipLocked();
  if (businessId) stale.andWhere({ businessId });

  const expired = (await db('appointments')
    .whereIn('id', stale)
    .update({
      status: 'expired' satisfies AppointmentStatus,
      updatedAt: db.fn.now() as unknown as Date,
    })
    .returning(['id', 'businessId'])) as { id: string; businessId: string }[];

  for (const hold of expired) {
    await insertAppointmentEvent(db, {
      appointmentId: hold.id,
      businessId: hold.businessId,
      type: 'expired',
      actor: 'system',
    });
  }
  return expired;
}

export async function cancelScheduledReminders(
  trx: Knex.Transaction,
  appointmentId: string,
): Promise<void> {
  await trx('reminders')
    .where({ appointmentId, status: 'scheduled' })
    .update({ status: 'cancelled', updatedAt: trx.fn.now() as unknown as Date });
}

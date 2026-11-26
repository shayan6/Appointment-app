import type { Knex } from '../../db/knex.js';
import type { OpeningHoursRow } from '../../db/tables.js';
import type { TimeRange } from './slot-engine.js';

export async function findOpeningHours(db: Knex, businessId: string): Promise<OpeningHoursRow[]> {
  return db('opening_hours').where({ businessId }).orderBy(['weekday', 'opensAt']);
}

export async function findTimeOff(
  db: Knex,
  businessId: string,
  range: TimeRange,
): Promise<TimeRange[]> {
  return db('time_off')
    .select('startsAt', 'endsAt')
    .where({ businessId })
    .andWhere('startsAt', '<', range.endsAt)
    .andWhere('endsAt', '>', range.startsAt);
}

/**
 * Times already taken in a range: confirmed appointments and holds that haven't expired.
 * `excludeAppointmentId` leaves one appointment out, so it can be moved within its own time.
 */
export async function findBusyRanges(
  db: Knex,
  businessId: string,
  range: TimeRange,
  now: Date,
  excludeAppointmentId?: string,
): Promise<TimeRange[]> {
  const query = db('appointments')
    .select(db.raw('lower(during) AS starts_at'), db.raw('upper(during) AS ends_at'))
    .where({ businessId })
    .andWhereRaw("during && tstzrange(?, ?, '[)')", [range.startsAt, range.endsAt])
    .andWhere((q) =>
      q
        .where({ status: 'confirmed' })
        .orWhere((held) => held.where({ status: 'held' }).andWhere('holdExpiresAt', '>', now)),
    );
  if (excludeAppointmentId) query.andWhereNot({ id: excludeAppointmentId });
  return query as unknown as Promise<TimeRange[]>;
}

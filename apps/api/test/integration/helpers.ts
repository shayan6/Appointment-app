import { randomUUID } from 'node:crypto';
import type { Knex } from '../../src/db/knex.js';
import { addDays, localDateOf, localTimeToUtc, type LocalDate } from '../../src/utils/time.js';

export const TEST_TZ = 'Asia/Karachi';

/** Businesses created by this test file, so cleanup never touches another file's data. */
const createdBusinessIds: string[] = [];

export type TestBusiness = {
  businessId: string;
  slug: string;
  serviceId: string;
  /** A date two days ahead, so slots are never in the past or inside the minimum notice. */
  date: LocalDate;
  /** The instant of a local clock time on `date`, e.g. at('10:30'). */
  at: (time: string) => Date;
};

/**
 * A fresh business open every day 09:00–17:00 with one 30-minute service.
 * Each test gets its own, so tests never interfere with each other.
 */
export async function createTestBusiness(db: Knex): Promise<TestBusiness> {
  const slug = `test-${randomUUID().slice(0, 8)}`;
  const [business] = await db('businesses')
    .insert({ slug, name: `Test ${slug}`, timezone: TEST_TZ })
    .returning('id');
  if (!business) throw new Error('test setup failed');
  createdBusinessIds.push(business.id);

  const [service] = await db('services')
    .insert({
      businessId: business.id,
      name: 'Consultation',
      durationMinutes: 30,
      priceMinor: 200000,
    })
    .returning('id');
  if (!service) throw new Error('test setup failed');

  await db('opening_hours').insert(
    [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
      businessId: business.id,
      weekday,
      opensAt: '09:00',
      closesAt: '17:00',
    })),
  );

  const date = addDays(localDateOf(new Date(), TEST_TZ), 2);
  return {
    businessId: business.id,
    slug,
    serviceId: service.id,
    date,
    at(time: string) {
      const [hours, minutes] = time.split(':').map(Number);
      return localTimeToUtc(date, (hours ?? 0) * 60 + (minutes ?? 0), TEST_TZ);
    },
  };
}

/**
 * Deletes the businesses this test file created (everything else cascades), plus
 * leftovers from crashed runs more than an hour old. Test files run in parallel,
 * so it must never delete another file's fresh data.
 */
export async function deleteTestBusinesses(db: Knex): Promise<void> {
  await db('businesses').whereIn('id', createdBusinessIds).delete();
  await db('businesses')
    .where('slug', 'like', 'test-%')
    .andWhere('createdAt', '<', new Date(Date.now() - 60 * 60_000))
    .delete();
}

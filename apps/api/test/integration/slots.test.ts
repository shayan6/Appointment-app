import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { slotsResponse } from '@appt/shared';
import { env } from '../../src/env.js';
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db/knex.js';
import { localDateOf } from '../../src/utils/time.js';
import { confirmHold, createHold } from '../../src/modules/bookings/bookings.service.js';
import { TEST_TZ, createTestBusiness, deleteTestBusinesses, type TestBusiness } from './helpers.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const db = createDb(env.DATABASE_URL);

afterAll(async () => {
  await deleteTestBusinesses(db);
  await db.destroy();
});

async function getSlots(business: TestBusiness, query: Record<string, string>) {
  const app = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });
  const params = new URLSearchParams(query);
  return app.inject(`/public/b/${business.slug}/slots?${params}`);
}

describe('GET /public/b/:slug/slots', () => {
  it('returns 7 days starting today in the business time zone', async () => {
    const business = await createTestBusiness(db);
    const res = await getSlots(business, { serviceId: business.serviceId });
    expect(res.statusCode).toBe(200);
    const body = slotsResponse.parse(res.json());
    expect(body.timezone).toBe(TEST_TZ);
    expect(body.days).toHaveLength(7);
    expect(body.days[0]?.date).toBe(localDateOf(new Date(), TEST_TZ));
  });

  it("lists a day's start times every 15 minutes, all free on an empty day", async () => {
    const business = await createTestBusiness(db);
    const body = slotsResponse.parse(
      (
        await getSlots(business, { serviceId: business.serviceId, from: business.date, days: '1' })
      ).json(),
    );
    const slots = body.days[0]?.slots ?? [];
    // 09:00–17:00 with a 30-minute service: 09:00, 09:15, ... 16:30
    expect(slots).toHaveLength(31);
    expect(slots[0]?.startsAt).toBe(business.at('09:00').toISOString());
    expect(slots.at(-1)?.startsAt).toBe(business.at('16:30').toISOString());
    expect(slots.every((s) => s.isAvailable)).toBe(true);
  });

  it('marks booked and overlapping times as taken, but still lists them', async () => {
    const business = await createTestBusiness(db);
    const hold = await createHold(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      startsAt: business.at('10:00'),
    });
    await confirmHold(db, {
      businessId: business.businessId,
      holdId: hold.holdId,
      customer: { name: 'Test', phone: '03001234567' },
      reminderChannels: [],
    });

    const body = slotsResponse.parse(
      (
        await getSlots(business, { serviceId: business.serviceId, from: business.date, days: '1' })
      ).json(),
    );
    const byTime = new Map(body.days[0]?.slots.map((s) => [s.startsAt, s.isAvailable]));
    expect(byTime.get(business.at('09:45').toISOString())).toBe(false); // 09:45–10:15 overlaps
    expect(byTime.get(business.at('10:00').toISOString())).toBe(false);
    expect(byTime.get(business.at('10:15').toISOString())).toBe(false);
    expect(byTime.get(business.at('10:30').toISOString())).toBe(true);
  });

  it("refuses a service of another business, or one that doesn't exist", async () => {
    const mine = await createTestBusiness(db);
    const theirs = await createTestBusiness(db);
    expect((await getSlots(mine, { serviceId: theirs.serviceId })).statusCode).toBe(404);
    expect((await getSlots(mine, { serviceId: randomUUID() })).statusCode).toBe(404);
  });

  it('validates the query', async () => {
    const business = await createTestBusiness(db);
    const queries: Record<string, string>[] = [
      { serviceId: 'not-a-uuid' },
      { serviceId: business.serviceId, from: '2026-02-30' },
      { serviceId: business.serviceId, days: '15' },
    ];
    for (const query of queries) {
      const res = await getSlots(business, query);
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('VALIDATION_ERROR');
    }
  });
});

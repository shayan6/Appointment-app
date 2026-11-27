import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bookingPageResponse } from '@appt/shared';
import { env } from '../../src/env.js';
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db/knex.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const db = createDb(env.DATABASE_URL);
const slug = `test-${randomUUID().slice(0, 8)}`;
const otherSlug = `test-${randomUUID().slice(0, 8)}`;

beforeAll(async () => {
  const [business] = await db('businesses')
    .insert({ slug, name: 'Test Clinic', timezone: 'Asia/Karachi' })
    .returning('id');
  const [other] = await db('businesses')
    .insert({ slug: otherSlug, name: 'Other Business' })
    .returning('id');
  if (!business || !other) throw new Error('test setup failed');

  await db('services').insert([
    {
      businessId: business.id,
      name: 'Second',
      durationMinutes: 30,
      priceMinor: 100000,
      sortOrder: 2,
    },
    { businessId: business.id, name: 'First', durationMinutes: 15, priceMinor: 0, sortOrder: 1 },
    {
      businessId: business.id,
      name: 'Hidden',
      durationMinutes: 30,
      priceMinor: 5000,
      isActive: false,
    },
    { businessId: other.id, name: 'Not ours', durationMinutes: 30, priceMinor: 5000 },
  ]);
});

afterAll(async () => {
  await db('businesses').whereIn('slug', [slug, otherSlug]).delete();
  await db.destroy();
});

async function getPage(pageSlug: string) {
  const app = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });
  return app.inject(`/public/b/${pageSlug}`);
}

describe('GET /public/b/:slug', () => {
  it('returns the business and its active services in order', async () => {
    const res = await getPage(slug);
    expect(res.statusCode).toBe(200);
    const body = bookingPageResponse.parse(res.json());
    expect(body.business.name).toBe('Test Clinic');
    expect(body.services.map((s) => s.name)).toEqual(['First', 'Second']);
    expect(body.services[1]?.price).toEqual({ amountMinor: 100000, currency: 'PKR' });
  });

  it("never includes another business's services", async () => {
    const body = bookingPageResponse.parse((await getPage(slug)).json());
    expect(body.services.some((s) => s.name === 'Not ours')).toBe(false);
  });

  it('accepts the slug in any letter case', async () => {
    const res = await getPage(slug.toUpperCase());
    expect(res.statusCode).toBe(200);
  });

  it('returns 404 for an unknown business', async () => {
    const res = await getPage('no-such-business');
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });

  it('returns 404 for a malformed slug', async () => {
    const res = await getPage('bad%20slug!');
    expect(res.statusCode).toBe(404);
  });
});

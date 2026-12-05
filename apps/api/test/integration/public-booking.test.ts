import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { confirmResponse, holdResponse } from '@appt/shared';
import { env } from '../../src/env.js';
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db/knex.js';
import { createFeatureService } from '../../src/modules/features/features.service.js';
import { PUBLIC_RATE_LIMITS } from '../../src/modules/public/public.routes.js';
import { createTestBusiness, deleteTestBusinesses, type TestBusiness } from './helpers.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const db = createDb(env.DATABASE_URL);
const features = createFeatureService(db, { log: { error() {}, warn() {} } });
const customer = { name: 'Ayesha Khan', phone: '0300 1234567' };

afterAll(async () => {
  await deleteTestBusinesses(db);
  await db.destroy();
});

/** A fresh app per test, so rate-limit counters start at zero. */
function app() {
  return buildApp({ db, corsOrigins: [], logLevel: 'silent' });
}

async function hold(
  business: TestBusiness,
  time: string,
  server?: Awaited<ReturnType<typeof app>>,
) {
  return (server ?? (await app())).inject({
    method: 'POST',
    url: `/public/b/${business.slug}/holds`,
    payload: { serviceId: business.serviceId, startsAt: business.at(time).toISOString() },
  });
}

async function confirm(
  business: TestBusiness,
  holdId: string,
  body: Record<string, unknown> = { ...customer, reminderChannels: ['whatsapp'] },
  server?: Awaited<ReturnType<typeof app>>,
) {
  return (server ?? (await app())).inject({
    method: 'POST',
    url: `/public/b/${business.slug}/holds/${holdId}/confirm`,
    payload: body,
  });
}

describe('holding a time', () => {
  it('holds a free time for 10 minutes', async () => {
    const business = await createTestBusiness(db);
    const res = await hold(business, '10:00');
    expect(res.statusCode).toBe(201);
    const body = holdResponse.parse(res.json());
    expect(body.startsAt).toBe(business.at('10:00').toISOString());
    expect(body.expiresInSeconds).toBe(600);
  });

  it('refuses a time someone else is holding, and one that is not a slot', async () => {
    const business = await createTestBusiness(db);
    await hold(business, '10:00');
    const taken = await hold(business, '10:00');
    expect(taken.statusCode).toBe(409);
    expect(taken.json().error.code).toBe('SLOT_TAKEN');

    const offGrid = await hold(business, '10:07');
    expect(offGrid.json().error.code).toBe('SLOT_UNAVAILABLE');
  });

  it('frees the time at once when the hold is released', async () => {
    const business = await createTestBusiness(db);
    const { holdId } = holdResponse.parse((await hold(business, '10:00')).json());
    const server = await app();
    function release() {
      return server.inject({ method: 'DELETE', url: `/public/b/${business.slug}/holds/${holdId}` });
    }

    expect((await release()).statusCode).toBe(204);
    expect((await release()).statusCode).toBe(204); // safe to call twice
    expect((await hold(business, '10:00')).statusCode).toBe(201);
  });
});

describe('confirming', () => {
  it('confirms with a reference and returns the stored phone number and channels', async () => {
    const business = await createTestBusiness(db);
    const { holdId } = holdResponse.parse((await hold(business, '10:00')).json());
    const res = await confirm(business, holdId, {
      ...customer,
      reminderChannels: ['whatsapp', 'sms', 'whatsapp'],
      notes: '  First visit  ',
    });

    expect(res.statusCode).toBe(200);
    const body = confirmResponse.parse(res.json());
    expect(body.refCode).toMatch(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
    expect(body.phone).toBe('+923001234567');
    expect(body.reminderChannels).toEqual(['whatsapp', 'sms']);

    const row = await db('appointments').where({ id: holdId }).first();
    expect(row?.status).toBe('confirmed');
    expect(row?.notes).toBe('First visit');
    expect(row?.reminderChannels).toEqual(['whatsapp', 'sms']);
  });

  it('refuses a reminder channel that the platform switched off for the business', async () => {
    const business = await createTestBusiness(db);
    // The owner offers voice, so it's the platform's flag that refuses it.
    await db('businesses')
      .where({ id: business.businessId })
      .update({ reminderChannels: ['whatsapp', 'sms', 'voice'] });
    await features.setFeature({
      businessId: business.businessId,
      featureKey: 'reminders.voice',
      enabled: false,
      changedBy: { via: 'test' },
    });
    const { holdId } = holdResponse.parse((await hold(business, '10:00')).json());
    const res = await confirm(business, holdId, { ...customer, reminderChannels: ['voice'] });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('FEATURE_DISABLED');

    // The hold is still there, and can be confirmed with an allowed channel
    const ok = await confirm(business, holdId, { ...customer, reminderChannels: ['sms'] });
    expect(ok.statusCode).toBe(200);
  });

  it('validates name and phone', async () => {
    const business = await createTestBusiness(db);
    const { holdId } = holdResponse.parse((await hold(business, '10:00')).json());
    for (const body of [
      { name: '  ', phone: '03001234567' },
      { name: 'Ayesha', phone: '12345' },
      { name: 'Ayesha', phone: '03001234567', reminderChannels: ['pigeon'] },
    ]) {
      const res = await confirm(business, holdId, body);
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('refuses an expired hold, and a hold that is confirmed already', async () => {
    const business = await createTestBusiness(db);
    const first = holdResponse.parse((await hold(business, '10:00')).json());
    await db('appointments')
      .where({ id: first.holdId })
      .update({ holdExpiresAt: new Date(Date.now() - 1000) });
    expect((await confirm(business, first.holdId)).json().error.code).toBe('HOLD_EXPIRED');

    const second = holdResponse.parse((await hold(business, '11:00')).json());
    expect((await confirm(business, second.holdId)).statusCode).toBe(200);
    expect((await confirm(business, second.holdId)).json().error.code).toBe(
      'INVALID_STATUS_CHANGE',
    );
  });

  it("can't confirm or release another business's hold, or one that doesn't exist", async () => {
    const mine = await createTestBusiness(db);
    const theirs = await createTestBusiness(db);
    const { holdId } = holdResponse.parse((await hold(mine, '10:00')).json());

    expect((await confirm(theirs, holdId)).statusCode).toBe(404);
    expect((await confirm(mine, randomUUID())).statusCode).toBe(404);
    expect((await confirm(mine, 'not-a-uuid')).statusCode).toBe(404);
    const release = await (
      await app()
    ).inject({
      method: 'DELETE',
      url: `/public/b/${theirs.slug}/holds/${holdId}`,
    });
    expect(release.statusCode).toBe(404);
  });
});

describe('rate limits', () => {
  it('limits confirmations per phone number', async () => {
    const business = await createTestBusiness(db);
    const server = await app();
    const { limit } = PUBLIC_RATE_LIMITS.confirmsPerPhone;
    const phone = '03009876543';

    // Attempts count even when they fail (here: unknown holds)
    for (let i = 0; i < limit; i++) {
      const res = await confirm(business, randomUUID(), { name: 'X', phone }, server);
      expect(res.statusCode).toBe(404);
    }
    const blocked = await confirm(business, randomUUID(), { name: 'X', phone }, server);
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe('RATE_LIMITED');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);

    // Another phone number is not affected
    const other = await confirm(
      business,
      randomUUID(),
      { name: 'X', phone: '03001112222' },
      server,
    );
    expect(other.statusCode).toBe(404);
  });
});

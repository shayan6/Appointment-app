import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { env } from '../../src/env.js';
import { createDb } from '../../src/db/knex.js';
import { login } from '../../src/modules/auth/auth.service.js';
import {
  createBusinessWithOwner,
  resetPassword,
} from '../../src/modules/businesses/businesses.service.js';
import { deleteTestBusinesses, trackTestBusiness } from './helpers.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const db = createDb(env.DATABASE_URL);

afterAll(async () => {
  await deleteTestBusinesses(db);
  await db.destroy();
});

/** Onboards a business with a unique slug and email, cleaned up after the file. */
async function onboard(overrides: Record<string, string> = {}) {
  const slug = `test-${randomUUID().slice(0, 8)}`;
  const result = await createBusinessWithOwner(db, {
    name: 'City Clinic',
    slug,
    ownerEmail: `Owner@${slug}.TEST`,
    ownerName: 'Dr. Sana',
    ...overrides,
  });
  trackTestBusiness(result.businessId);
  return result;
}

describe('onboarding a client', () => {
  it('creates the business and an owner who can log in with the temporary password', async () => {
    const result = await onboard();
    expect(result.temporaryPassword).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}-[a-z2-9]{4}$/);
    expect(result.ownerEmail).toBe(`owner@${result.slug}.test`);

    const business = await db('businesses').where({ id: result.businessId }).first();
    expect(business?.timezone).toBe('Asia/Karachi');
    const session = await login(db, {
      email: result.ownerEmail,
      password: result.temporaryPassword,
    });
    expect(session.auth.businessId).toBe(result.businessId);
    expect(session.auth.role).toBe('owner');
  });

  it('refuses a slug or email that is taken, without creating anything', async () => {
    const first = await onboard();

    await expect(onboard({ slug: first.slug })).rejects.toMatchObject({
      statusCode: 409,
      code: 'CONFLICT',
    });

    // The business is created first, so a taken email must roll it back.
    const unusedSlug = `test-${randomUUID().slice(0, 8)}`;
    await expect(onboard({ slug: unusedSlug, ownerEmail: first.ownerEmail })).rejects.toMatchObject(
      {
        statusCode: 409,
        message: expect.stringContaining('email'),
      },
    );
    expect(await db('businesses').where({ slug: unusedSlug }).first()).toBeUndefined();
  });

  it('checks the slug and time zone', async () => {
    await expect(onboard({ slug: 'City Clinic!' })).rejects.toThrow('lowercase letters');
    await expect(onboard({ timezone: 'Mars/Base' })).rejects.toThrow('Unknown time zone');
  });
});

describe('resetting a password', () => {
  it('replaces the password and logs the user out everywhere', async () => {
    const result = await onboard();
    const { auth } = await login(db, {
      email: result.ownerEmail,
      password: result.temporaryPassword,
    });

    const { temporaryPassword } = await resetPassword(db, { email: result.ownerEmail });
    expect(temporaryPassword).not.toBe(result.temporaryPassword);
    expect(await db('sessions').where({ userId: auth.userId }).first()).toBeUndefined();
    await expect(
      login(db, { email: result.ownerEmail, password: result.temporaryPassword }),
    ).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await expect(
      login(db, { email: result.ownerEmail, password: temporaryPassword }),
    ).resolves.toBeDefined();
  });

  it('says when there is no such account', async () => {
    await expect(resetPassword(db, { email: 'nobody@nowhere.test' })).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});

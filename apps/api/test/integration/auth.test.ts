import { afterAll, describe, expect, it } from 'vitest';
import { meResponse } from '@appt/shared';
import { env } from '../../src/env.js';
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db/knex.js';
import { LOGIN_RATE_LIMITS } from '../../src/modules/auth/auth.routes.js';
import { SESSION_DAYS } from '../../src/modules/auth/auth.service.js';
import { createFeatureService } from '../../src/modules/features/features.service.js';
import { hashToken } from '../../src/utils/tokens.js';
import { createTestBusiness, createTestOwner, deleteTestBusinesses } from './helpers.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const db = createDb(env.DATABASE_URL);

afterAll(async () => {
  await deleteTestBusinesses(db);
  await db.destroy();
});

/** A fresh app per test, so rate-limit counters start at zero. */
function app(options: { secureCookies?: boolean } = {}) {
  return buildApp({ db, corsOrigins: [], logLevel: 'silent', ...options });
}

type App = Awaited<ReturnType<typeof app>>;

async function logIn(server: App, email: string, password: string) {
  return server.inject({ method: 'POST', url: '/auth/login', payload: { email, password } });
}

/** "appt_session=abc; Path=/; …" → "appt_session=abc", to send back as a Cookie header. */
function cookieFrom(res: { headers: Record<string, unknown> }): string {
  return String(res.headers['set-cookie']).split(';')[0] ?? '';
}

function me(server: App, cookie?: string) {
  return server.inject({ method: 'GET', url: '/auth/me', headers: cookie ? { cookie } : {} });
}

describe('logging in', () => {
  it('starts a session in an httpOnly cookie and returns the owner, business and features', async () => {
    const business = await createTestBusiness(db);
    const owner = await createTestOwner(db, business);
    const server = await app();

    // Email is matched however it's typed
    const res = await logIn(server, `  ${owner.email.toUpperCase()} `, owner.password);
    expect(res.statusCode).toBe(200);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(
      /^appt_session=[\w-]{43}; Path=\/; Max-Age=\d+; HttpOnly; SameSite=Lax$/,
    );
    expect(Number(/Max-Age=(\d+)/.exec(cookie)?.[1])).toBeGreaterThan((SESSION_DAYS - 1) * 86_400);

    const body = meResponse.parse(res.json());
    expect(body.user.email).toBe(owner.email);
    expect(body.business?.id).toBe(business.businessId);
    expect(body.features).toContain('reminders.whatsapp');

    // Only a hash of the token is stored
    const token = cookieFrom(res).split('=')[1] ?? '';
    expect(await db('sessions').where({ tokenHash: token }).first()).toBeUndefined();
    expect(
      await db('sessions')
        .where({ tokenHash: hashToken(token) })
        .first(),
    ).toBeDefined();
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const business = await createTestBusiness(db);
    const owner = await createTestOwner(db, business);
    const server = await app();

    const wrongPassword = await logIn(server, owner.email, 'wrong password');
    const unknownEmail = await logIn(server, `nobody@${business.slug}.test`, owner.password);
    for (const res of [wrongPassword, unknownEmail]) {
      expect(res.statusCode).toBe(401);
      expect(res.json().error).toEqual({
        code: 'INVALID_CREDENTIALS',
        message: 'Wrong email or password',
      });
      expect(res.headers['set-cookie']).toBeUndefined();
    }
  });

  it('rejects a malformed request', async () => {
    const res = await logIn(await app(), 'not-an-email', '');
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('marks the cookie Secure in production', async () => {
    const business = await createTestBusiness(db);
    const owner = await createTestOwner(db, business);
    const res = await logIn(await app({ secureCookies: true }), owner.email, owner.password);
    expect(String(res.headers['set-cookie'])).toMatch(/; Secure$/);
  });

  it('limits attempts per email, so passwords can’t be guessed', async () => {
    const business = await createTestBusiness(db);
    const owner = await createTestOwner(db, business);
    const server = await app();

    for (let i = 0; i < LOGIN_RATE_LIMITS.perEmail.limit; i++) {
      expect((await logIn(server, owner.email, 'guess')).statusCode).toBe(401);
    }
    const blocked = await logIn(server, owner.email, owner.password);
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe('RATE_LIMITED');
  });
});

describe('sessions', () => {
  it('answers /auth/me only with a valid session', async () => {
    const business = await createTestBusiness(db);
    const owner = await createTestOwner(db, business);
    const server = await app();
    const cookie = cookieFrom(await logIn(server, owner.email, owner.password));

    expect((await me(server, cookie)).statusCode).toBe(200);
    for (const res of [await me(server), await me(server, 'appt_session=made-up-token')]) {
      expect(res.statusCode).toBe(401);
      expect(res.json().error.code).toBe('UNAUTHORIZED');
    }
  });

  it('shows each owner only their own business', async () => {
    const businessA = await createTestBusiness(db);
    const businessB = await createTestBusiness(db);
    const ownerA = await createTestOwner(db, businessA);
    const ownerB = await createTestOwner(db, businessB);
    const server = await app();

    const meA = meResponse.parse(
      (await me(server, cookieFrom(await logIn(server, ownerA.email, ownerA.password)))).json(),
    );
    const meB = meResponse.parse(
      (await me(server, cookieFrom(await logIn(server, ownerB.email, ownerB.password)))).json(),
    );
    expect(meA.business?.id).toBe(businessA.businessId);
    expect(meB.business?.id).toBe(businessB.businessId);
  });

  it('lists only the features switched on for the business', async () => {
    const business = await createTestBusiness(db);
    const owner = await createTestOwner(db, business);
    await createFeatureService(db, { log: { error() {}, warn() {} } }).setFeature({
      businessId: business.businessId,
      featureKey: 'reminders.voice',
      enabled: false,
      changedBy: { via: 'test' },
    });
    const server = await app();
    const body = meResponse.parse(
      (await me(server, cookieFrom(await logIn(server, owner.email, owner.password)))).json(),
    );
    expect(body.features).not.toContain('reminders.voice');
    expect(body.features).toContain('reminders.sms');
  });

  it('refuses an expired session', async () => {
    const business = await createTestBusiness(db);
    const owner = await createTestOwner(db, business);
    const server = await app();
    const cookie = cookieFrom(await logIn(server, owner.email, owner.password));

    await db('sessions')
      .where({ userId: owner.userId })
      .update({ expiresAt: new Date(Date.now() - 1000) });
    expect((await me(server, cookie)).statusCode).toBe(401);
  });

  it('extends a session that is in use, and refreshes the cookie', async () => {
    const business = await createTestBusiness(db);
    const owner = await createTestOwner(db, business);
    const server = await app();
    const cookie = cookieFrom(await logIn(server, owner.email, owner.password));

    // Used a moment ago: no database write, no new cookie
    expect((await me(server, cookie)).headers['set-cookie']).toBeUndefined();

    // Last used two hours ago, close to expiring: extended to a full session again
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60_000);
    await db('sessions')
      .where({ userId: owner.userId })
      .update({ lastSeenAt: twoHoursAgo, expiresAt: new Date(Date.now() + 60_000) });
    const res = await me(server, cookie);
    expect(res.statusCode).toBe(200);
    expect(String(res.headers['set-cookie'])).toMatch(/^appt_session=/);
    const session = await db('sessions').where({ userId: owner.userId }).first();
    expect(session?.expiresAt.getTime()).toBeGreaterThan(
      Date.now() + (SESSION_DAYS - 1) * 86_400_000,
    );
  });

  it('ends the session on logout and clears the cookie', async () => {
    const business = await createTestBusiness(db);
    const owner = await createTestOwner(db, business);
    const server = await app();
    const cookie = cookieFrom(await logIn(server, owner.email, owner.password));

    const res = await server.inject({ method: 'POST', url: '/auth/logout', headers: { cookie } });
    expect(res.statusCode).toBe(204);
    expect(String(res.headers['set-cookie'])).toMatch(/^appt_session=; Path=\/; Max-Age=0;/);
    expect(await db('sessions').where({ userId: owner.userId }).first()).toBeUndefined();
    expect((await me(server, cookie)).statusCode).toBe(401);

    // Logging out without a session is fine too
    expect((await server.inject({ method: 'POST', url: '/auth/logout' })).statusCode).toBe(204);
  });
});

import { describe, expect, it } from 'vitest';
import { healthResponse } from '@appt/shared';
import type { Knex } from '../src/db/knex.js';
import { buildApp } from '../src/app.js';
import { AppError } from '../src/lib/errors.js';

function fakeDb(isUp: boolean): Knex {
  return {
    raw: async () => (isUp ? {} : Promise.reject(new Error('db down'))),
  } as unknown as Knex;
}

function appWith(isDbUp: boolean) {
  return buildApp({ db: fakeDb(isDbUp), corsOrigins: [], logLevel: 'silent' });
}

describe('GET /health', () => {
  it('returns 200 when the database is up', async () => {
    const res = await (await appWith(true)).inject('/health');
    expect(res.statusCode).toBe(200);
    expect(healthResponse.parse(res.json()).database).toBe('ok');
  });

  it('returns 503 when the database is down', async () => {
    const res = await (await appWith(false)).inject('/health');
    expect(res.statusCode).toBe(503);
    expect(res.json().database).toBe('down');
  });
});

describe('unknown routes', () => {
  it('use the shared error shape', async () => {
    const res = await (await appWith(true)).inject('/nope');
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });
});

describe('error handler', () => {
  it('returns the status and code of an AppError', async () => {
    const app = await appWith(true);
    app.get('/conflict', async () => {
      throw new AppError(409, 'SLOT_TAKEN', 'This time was just booked');
    });
    const res = await app.inject('/conflict');
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({
      error: { code: 'SLOT_TAKEN', message: 'This time was just booked' },
    });
  });

  it('hides the details of unexpected errors', async () => {
    const app = await appWith(true);
    app.get('/boom', async () => {
      throw new Error('connection string with password');
    });
    const res = await app.inject('/boom');
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
    });
  });
});

describe('malformed requests', () => {
  it('use our error codes, not Fastify internals', async () => {
    const res = await (
      await appWith(true)
    ).inject({
      method: 'POST',
      url: '/health',
      headers: { 'content-type': 'application/json' },
      payload: '{bad',
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('BAD_REQUEST');
  });
});

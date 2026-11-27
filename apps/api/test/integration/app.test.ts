import { describe, expect, it } from 'vitest';
import { healthResponse } from '@appt/shared';
import type { Knex } from '../../src/db/knex.js';
import { buildApp } from '../../src/app.js';
import { AppError } from '../../src/utils/errors.js';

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

describe('CORS', () => {
  async function corsHeader(origin: string, allowLocalhostOrigins: boolean) {
    const app = await buildApp({
      db: fakeDb(true),
      corsOrigins: ['https://book.example.com'],
      allowLocalhostOrigins,
      logLevel: 'silent',
    });
    const res = await app.inject({ url: '/health', headers: { origin } });
    return res.headers['access-control-allow-origin'];
  }

  it('allows the configured origins', async () => {
    expect(await corsHeader('https://book.example.com', false)).toBe('https://book.example.com');
  });

  it('allows any localhost port in development', async () => {
    expect(await corsHeader('http://localhost:5174', true)).toBe('http://localhost:5174');
    expect(await corsHeader('http://127.0.0.1:5173', true)).toBe('http://127.0.0.1:5173');
  });

  it('allows the methods the apps use, such as DELETE to release a hold', async () => {
    const app = await buildApp({
      db: fakeDb(true),
      corsOrigins: ['https://book.example.com'],
      logLevel: 'silent',
    });
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/public/b/demo/holds/00000000-0000-4000-8000-000000000000',
      headers: { origin: 'https://book.example.com', 'access-control-request-method': 'DELETE' },
    });
    expect(res.statusCode).toBe(204);
    expect(String(res.headers['access-control-allow-methods'])).toContain('DELETE');
  });

  it('does not allow localhost or other sites in production', async () => {
    expect(await corsHeader('http://localhost:5174', false)).toBe(undefined);
    expect(await corsHeader('http://localhost.evil.com', true)).toBe(undefined);
    expect(await corsHeader('https://evil.example.com', true)).toBe(undefined);
  });
});

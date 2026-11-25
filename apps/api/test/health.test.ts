import { describe, expect, it } from 'vitest';
import { healthResponse } from '@appt/shared';
import type { Knex } from '../src/db/knex.js';
import { buildApp } from '../src/app.js';

const fakeDb = (up: boolean) =>
  ({ raw: async () => (up ? {} : Promise.reject(new Error('db down'))) }) as unknown as Knex;

const appWith = (dbUp: boolean) =>
  buildApp({ db: fakeDb(dbUp), corsOrigins: [], logLevel: 'silent' });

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

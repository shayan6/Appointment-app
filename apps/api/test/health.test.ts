import { describe, expect, it } from 'vitest';
import type { Knex } from '@appt/db';
import type { Redis } from 'ioredis';
import { healthResponse } from '@appt/contracts';
import { buildApp } from '../src/app.js';

function fakeDeps(opts: { dbUp: boolean; redisUp: boolean }) {
  const db = { raw: async () => (opts.dbUp ? {} : Promise.reject(new Error('db down'))) } as unknown as Knex;
  const redis = {
    ping: async () => (opts.redisUp ? 'PONG' : Promise.reject(new Error('redis down'))),
  } as unknown as Redis;
  return { db, redis };
}

async function app(opts: { dbUp: boolean; redisUp: boolean }) {
  return buildApp({ deps: fakeDeps(opts), corsOrigins: [], logLevel: 'silent' });
}

describe('GET /health', () => {
  it('returns 200 when all dependencies are up', async () => {
    const res = await (await app({ dbUp: true, redisUp: true })).inject('/health');
    expect(res.statusCode).toBe(200);
    const body = healthResponse.parse(res.json());
    expect(body.checks).toEqual({ database: 'ok', redis: 'ok' });
  });

  it('returns 503 when a dependency is down', async () => {
    const res = await (await app({ dbUp: true, redisUp: false })).inject('/health');
    expect(res.statusCode).toBe(503);
    expect(res.json().checks.redis).toBe('down');
  });
});

describe('unknown routes', () => {
  it('use the shared error shape', async () => {
    const res = await (await app({ dbUp: true, redisUp: true })).inject('/nope');
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });
});

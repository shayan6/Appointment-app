import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { Knex } from '../../../src/db/knex.js';
import { buildApp } from '../../../src/app.js';
import { defineEndpoint, type Middleware } from '../../../src/http/endpoint.js';
import { registerEndpoints } from '../../../src/http/register-endpoints.js';

/** No database: these endpoints never reach one. */
const fakeDb = { raw: async () => ({}) } as unknown as Knex;

const UUID = '00000000-0000-4000-8000-000000000001';

const probe = defineEndpoint({
  method: 'post',
  path: '/probe/:id',
  access: 'public',
  validate: {
    params: z.object({ id: z.string().uuid() }),
    query: z.object({ n: z.coerce.number() }),
    body: z.object({ name: z.string() }),
  },
  handler: async ({ params, query, body }) => ({ id: params.id, n: query.n, name: body.name }),
});

async function appWith(...endpoints: Parameters<typeof registerEndpoints>[1]) {
  const app = await buildApp({ db: fakeDb, corsOrigins: [], logLevel: 'silent' });
  registerEndpoints(app, endpoints);
  return app;
}

describe('registerEndpoints', () => {
  it('gives the handler the parsed body, query and params', async () => {
    const app = await appWith(probe);
    const res = await app.inject({
      method: 'POST',
      url: `/probe/${UUID}?n=2`,
      payload: { name: 'a' },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ id: UUID, n: 2, name: 'a' });
  });

  it('answers 404 NOT_FOUND for invalid path params, before checking the body', async () => {
    const app = await appWith(probe);
    const res = await app.inject({ method: 'POST', url: '/probe/not-a-uuid?n=2', payload: {} });
    expect(res.statusCode).toBe(404);
    expect(res.json().error.code).toBe('NOT_FOUND');
  });

  it('answers 400 VALIDATION_ERROR for an invalid or missing body', async () => {
    const app = await appWith(probe);
    const invalid = await app.inject({ method: 'POST', url: `/probe/${UUID}?n=2`, payload: {} });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json().error.code).toBe('VALIDATION_ERROR');
    const missing = await app.inject({ method: 'POST', url: `/probe/${UUID}?n=2` });
    expect(missing.statusCode).toBe(400);
    expect(missing.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('answers 400 VALIDATION_ERROR for an invalid query', async () => {
    const app = await appWith(probe);
    const res = await app.inject({
      method: 'POST',
      url: `/probe/${UUID}?n=abc`,
      payload: { name: 'a' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
  });

  it('uses the configured success status', async () => {
    const created = defineEndpoint({
      method: 'post',
      path: '/probe-created',
      access: 'public',
      status: 201,
      handler: async () => ({ ok: true }),
    });
    const emptied = defineEndpoint({
      method: 'delete',
      path: '/probe-empty',
      access: 'public',
      status: 204,
      handler: async () => undefined,
    });
    const app = await appWith(created, emptied);

    const res201 = await app.inject({ method: 'POST', url: '/probe-created' });
    expect(res201.statusCode).toBe(201);
    expect(res201.json()).toEqual({ ok: true });
    const res204 = await app.inject({ method: 'DELETE', url: '/probe-empty' });
    expect(res204.statusCode).toBe(204);
    expect(res204.body).toBe('');
  });

  it('runs middlewares in order, before validation', async () => {
    const seen: string[] = [];
    function mark(name: string): Middleware {
      return async () => {
        seen.push(name);
      };
    }
    const ordered = defineEndpoint({
      method: 'post',
      path: '/probe-ordered',
      access: 'public',
      validate: { body: z.object({ name: z.string() }) },
      middlewares: [mark('a'), mark('b')],
      handler: async () => ({}),
    });
    const app = await appWith(ordered);

    const res = await app.inject({ method: 'POST', url: '/probe-ordered', payload: {} });
    expect(res.statusCode).toBe(400);
    expect(seen).toEqual(['a', 'b']);
  });

  it('refuses session and owner endpoints without a login', async () => {
    const forSession = defineEndpoint({
      method: 'get',
      path: '/probe-session',
      access: 'session',
      handler: async () => ({}),
    });
    const forOwner = defineEndpoint({
      method: 'get',
      path: '/probe-owner',
      access: 'owner',
      handler: async () => ({}),
    });
    const app = await appWith(forSession, forOwner);

    for (const url of ['/probe-session', '/probe-owner']) {
      const res = await app.inject(url);
      expect(res.statusCode).toBe(401);
      expect(res.json().error.code).toBe('UNAUTHORIZED');
    }
  });
});

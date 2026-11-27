import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ApiRequestError, apiRequest, setUnauthorizedHandler } from '../../src/services/api-client';

const realFetch = globalThis.fetch;
const calls: { url: string; init: RequestInit | undefined }[] = [];

/** Replaces fetch with one that answers every request with this status and body. */
function respondWith(status: number, body: unknown) {
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response(body === null ? null : JSON.stringify(body), { status });
  };
}

afterEach(() => {
  globalThis.fetch = realFetch;
  calls.length = 0;
  setUnauthorizedHandler(null);
});

describe('apiRequest', () => {
  it('sends the login cookie and JSON, and validates the response', async () => {
    respondWith(200, { ok: true });
    const result = await apiRequest('/things', {
      method: 'POST',
      body: { name: 'x' },
      parse: (data) => z.object({ ok: z.boolean() }).parse(data),
    });
    expect(result).toEqual({ ok: true });
    expect(calls[0]?.url).toBe('http://localhost:4000/things');
    expect(calls[0]?.init?.credentials).toBe('include');
    expect(calls[0]?.init?.body).toBe('{"name":"x"}');
  });

  it('throws the API error code, and reports a 401 as the session ending', async () => {
    let ended = 0;
    setUnauthorizedHandler(() => (ended += 1));

    respondWith(401, { error: { code: 'UNAUTHORIZED', message: 'Please log in' } });
    await expect(apiRequest('/auth/me')).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });
    expect(ended).toBe(1);

    // A wrong password at login is also a 401, but not an ended session
    respondWith(401, {
      error: { code: 'INVALID_CREDENTIALS', message: 'Wrong email or password' },
    });
    await expect(apiRequest('/auth/login', { method: 'POST' })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(ended).toBe(1);
  });

  it('copes with error responses that are not JSON', async () => {
    globalThis.fetch = async () => new Response('Bad gateway', { status: 502 });
    const error = await apiRequest('/x').catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiRequestError);
    expect((error as ApiRequestError).code).toBe('UNKNOWN');
  });
});

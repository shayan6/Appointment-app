import { describe, expect, it } from 'vitest';
import { parseCookies, serializeCookie } from '../../../src/utils/cookies.js';

describe('parseCookies', () => {
  it('reads name=value pairs, decoding values', () => {
    expect(parseCookies('a=1; appt_session=abc%2Bdef; empty=')).toEqual({
      a: '1',
      appt_session: 'abc+def',
      empty: '',
    });
  });

  it('skips malformed parts and keeps the first of duplicate names', () => {
    expect(parseCookies('junk; =x; a=1; a=2; bad=%E0%A4%A')).toEqual({ a: '1' });
    expect(parseCookies(undefined)).toEqual({});
  });
});

describe('serializeCookie', () => {
  it('writes an httpOnly, SameSite=Lax cookie, Secure when asked', () => {
    expect(serializeCookie('s', 'a b', { maxAgeSeconds: 60.7, secure: false })).toBe(
      's=a%20b; Path=/; Max-Age=60; HttpOnly; SameSite=Lax',
    );
    expect(serializeCookie('s', '', { maxAgeSeconds: -5, secure: true })).toBe(
      's=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax; Secure',
    );
  });
});

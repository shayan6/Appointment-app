import { describe, expect, it } from 'vitest';
import { normalizePhone } from '../src/phone';

describe('normalizePhone', () => {
  it('converts Pakistani mobile numbers to international format', () => {
    expect(normalizePhone('0300 1234567')).toBe('+923001234567');
    expect(normalizePhone('0300-1234567')).toBe('+923001234567');
    expect(normalizePhone('923001234567')).toBe('+923001234567');
    expect(normalizePhone('+92 300 1234567')).toBe('+923001234567');
    expect(normalizePhone('0092 300 1234567')).toBe('+923001234567');
  });

  it('keeps other international numbers', () => {
    expect(normalizePhone('+372 5123 4567')).toBe('+37251234567');
  });

  it('rejects things that are not phone numbers', () => {
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('call me')).toBeNull();
    expect(normalizePhone('+0123456789')).toBeNull();
  });
});

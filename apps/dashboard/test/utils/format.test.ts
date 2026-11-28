import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDateTime,
  formatDuration,
  formatPhone,
  formatPrice,
  formatTime,
  rupeesToMinor,
} from '../../src/utils/format';
import { plain } from '../render';

describe('format', () => {
  it('shows prices, durations, dates and times the way owners read them', () => {
    expect(plain(formatPrice({ amountMinor: 150000, currency: 'PKR' }))).toBe('Rs 1,500');
    expect(formatPrice({ amountMinor: 0, currency: 'PKR' })).toBe('Free');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(90)).toBe('1 h 30 min');
    expect(formatDate('2026-12-01')).toBe('Tue, 1 Dec 2026');
    expect(plain(formatDateTime('2026-12-01T05:00:00.000Z', 'Asia/Karachi'))).toBe(
      'Tue, 1 Dec, 10:00 am',
    );
  });

  it('turns rupees into paisa without rounding errors', () => {
    expect(rupeesToMinor(1500)).toBe(150000);
    expect(rupeesToMinor(19.99)).toBe(1999);
  });

  it('shows times in the business time zone and phone numbers the local way', () => {
    expect(plain(formatTime('2026-12-01T05:00:00.000Z', 'Asia/Karachi'))).toBe('10:00 am');
    expect(formatPhone('+923001234567')).toBe('0300 1234567');
    expect(formatPhone('+441234567890')).toBe('+441234567890');
  });
});

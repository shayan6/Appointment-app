import { describe, expect, it } from 'vitest';
import { translate, type MessageKey, type MessageParams } from '../../src/i18n/messages';
import {
  formatCountdown,
  formatDate,
  formatDuration,
  formatList,
  formatPhone,
  formatPrice,
  formatTime,
  isolate,
  localDateOf,
} from '../../src/utils/format';

function en(key: MessageKey, params?: MessageParams) {
  return translate('en', key, params);
}

function ur(key: MessageKey, params?: MessageParams) {
  return translate('ur', key, params);
}

/** Intl separates "Rs" and the amount with a non-breaking space. */
function plain(text: string): string {
  return text.replace(/\s/g, ' ');
}

describe('formatPrice', () => {
  it('formats rupees from paisa, without decimals for whole amounts', () => {
    expect(plain(formatPrice({ amountMinor: 150000, currency: 'PKR' }, 'en-PK', en))).toBe(
      'Rs 1,500',
    );
  });

  it('shows paisa when there are any', () => {
    expect(plain(formatPrice({ amountMinor: 150050, currency: 'PKR' }, 'en-PK', en))).toBe(
      'Rs 1,500.50',
    );
  });

  it('says "Free" for a zero price, in the right language', () => {
    expect(formatPrice({ amountMinor: 0, currency: 'PKR' }, 'en-PK', en)).toBe('Free');
    expect(formatPrice({ amountMinor: 0, currency: 'PKR' }, 'ur-PK', ur)).toBe('مفت');
  });
});

describe('formatDuration', () => {
  it('uses minutes, hours, or both', () => {
    expect(formatDuration(45, en)).toBe('45 min');
    expect(formatDuration(60, en)).toBe('1 h');
    expect(formatDuration(90, en)).toBe('1 h 30 min');
    expect(formatDuration(90, ur)).toBe('1 گھنٹہ 30 منٹ');
  });
});

describe('formatTime', () => {
  it("shows the time in the business's time zone", () => {
    expect(plain(formatTime('2026-11-28T05:15:00.000Z', 'en-PK', 'Asia/Karachi'))).toBe('10:15 am');
  });
});

describe('formatDate', () => {
  it('formats a calendar date without shifting it to another day', () => {
    expect(formatDate('2026-11-28', 'en-PK')).toBe('Sat, 28 Nov');
    expect(formatDate('2026-11-28', 'ur-PK')).toBe('ہفتہ، 28 نومبر');
    expect(formatDate('2026-11-28', 'en-PK', 'long')).toBe('Saturday, 28 November');
  });
});

describe('isolate', () => {
  it('wraps text in first-strong-isolate and pop-directional-isolate marks', () => {
    const wrapped = isolate('12:15 PM');
    expect(wrapped.charCodeAt(0)).toBe(0x2068);
    expect(wrapped.slice(1, -1)).toBe('12:15 PM');
    expect(wrapped.charCodeAt(wrapped.length - 1)).toBe(0x2069);
  });
});

describe('formatPhone', () => {
  it('writes Pakistani mobile numbers the local way, and leaves others as they are', () => {
    expect(formatPhone('+923001234567')).toBe('0300 1234567');
    expect(formatPhone('+447700900123')).toBe('+447700900123');
  });
});

describe('formatCountdown', () => {
  it('shows minutes and seconds', () => {
    expect(formatCountdown(600)).toBe('10:00');
    expect(formatCountdown(65)).toBe('1:05');
    expect(formatCountdown(0)).toBe('0:00');
  });
});

describe('formatList', () => {
  it('joins items in the language of the page', () => {
    expect(formatList(['WhatsApp', 'SMS'], 'en-PK')).toBe('WhatsApp and SMS');
    expect(formatList(['WhatsApp'], 'en-PK')).toBe('WhatsApp');
  });
});

describe('dates at the business', () => {
  it('finds the business date of an instant, whatever the device is set to', () => {
    // 20:00 UTC on 29 Nov is already 30 Nov in Karachi.
    expect(localDateOf('2026-11-29T20:00:00.000Z', 'Asia/Karachi')).toBe('2026-11-30');
  });
});

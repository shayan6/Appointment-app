import { describe, expect, it } from 'vitest';
import { buildIcs } from '../../src/utils/ics';

const event = {
  uid: 'K7P-4QX@demo',
  title: 'Haircut · Demo Salon',
  startsAt: '2026-11-30T05:00:00.000Z',
  endsAt: '2026-11-30T05:30:00.000Z',
  description: 'Reference: K7P-4QX',
  location: 'Shop 4, Main Road; Karachi',
};

describe('buildIcs', () => {
  it('writes one event with UTC times and CRLF line endings', () => {
    const ics = buildIcs(event, new Date('2026-11-27T10:00:00Z'));
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VEVENT\r\nEND:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('DTSTART:20261130T050000Z\r\n');
    expect(ics).toContain('DTEND:20261130T053000Z\r\n');
    expect(ics).toContain('DTSTAMP:20261127T100000Z\r\n');
    expect(ics).toContain('UID:K7P-4QX@demo\r\n');
  });

  it('escapes commas, semicolons and line breaks, and leaves out empty fields', () => {
    const ics = buildIcs({ ...event, description: 'Line one\nLine two', location: null });
    expect(ics).toContain('DESCRIPTION:Line one\\nLine two\r\n');
    expect(ics).not.toContain('LOCATION');
    expect(buildIcs(event)).toContain('LOCATION:Shop 4\\, Main Road\\; Karachi\r\n');
  });

  it('folds long lines at 75 bytes without splitting Urdu characters', () => {
    const title = 'ہیئر کٹ اور داڑھی کی تراش خراش، ڈیمو سیلون کراچی میں';
    const ics = buildIcs({ ...event, title });
    const lines = ics.split('\r\n');
    for (const line of lines) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    // Unfolding (removing CRLF + space) gives back the full line
    expect(ics.replace(/\r\n /g, '')).toContain(`SUMMARY:${title.replace(/,/g, '\\,')}\r\n`);
  });
});

import { describe, expect, it } from 'vitest';
import {
  addDays,
  isValidLocalDate,
  isoWeekday,
  localDateOf,
  localDayRange,
  localTimeToUtc,
  parseTimeOfDay,
  timeZoneOffsetMinutes,
} from '../../../src/utils/time.js';

describe('localTimeToUtc', () => {
  it('converts Karachi local time (UTC+5, no daylight saving)', () => {
    expect(localTimeToUtc('2026-12-01', 9 * 60, 'Asia/Karachi').toISOString()).toBe(
      '2026-12-01T04:00:00.000Z',
    );
  });

  it('handles local times after midnight UTC', () => {
    expect(localTimeToUtc('2026-12-01', 2 * 60, 'Asia/Karachi').toISOString()).toBe(
      '2026-11-30T21:00:00.000Z',
    );
  });

  it('uses the right offset on both sides of a daylight saving change', () => {
    // Tallinn: UTC+2 in winter, UTC+3 from 29 March 2026
    expect(localTimeToUtc('2026-03-28', 9 * 60, 'Europe/Tallinn').toISOString()).toBe(
      '2026-03-28T07:00:00.000Z',
    );
    expect(localTimeToUtc('2026-03-29', 9 * 60, 'Europe/Tallinn').toISOString()).toBe(
      '2026-03-29T06:00:00.000Z',
    );
  });

  it('moves a skipped clock time forward by the gap', () => {
    // 03:00 → 04:00 on 29 March 2026 in Tallinn, so 03:30 doesn't exist
    expect(localTimeToUtc('2026-03-29', 3 * 60 + 30, 'Europe/Tallinn').toISOString()).toBe(
      '2026-03-29T01:30:00.000Z',
    );
  });

  it('picks the first occurrence of a repeated clock time', () => {
    // 04:00 → 03:00 on 25 October 2026 in Tallinn, so 03:30 happens twice
    expect(localTimeToUtc('2026-10-25', 3 * 60 + 30, 'Europe/Tallinn').toISOString()).toBe(
      '2026-10-25T00:30:00.000Z',
    );
  });
});

describe('localDateOf', () => {
  it('gives the local calendar date, which can differ from the UTC date', () => {
    const instant = new Date('2026-11-30T21:00:00Z');
    expect(localDateOf(instant, 'Asia/Karachi')).toBe('2026-12-01');
    expect(localDateOf(instant, 'UTC')).toBe('2026-11-30');
  });
});

describe('timeZoneOffsetMinutes', () => {
  it('returns minutes ahead of UTC', () => {
    expect(timeZoneOffsetMinutes(new Date('2026-06-01T00:00:00Z'), 'Asia/Karachi')).toBe(300);
    expect(timeZoneOffsetMinutes(new Date('2026-06-01T00:00:00Z'), 'Europe/Tallinn')).toBe(180);
  });
});

describe('date helpers', () => {
  it('computes ISO weekdays', () => {
    expect(isoWeekday('2026-11-30')).toBe(1); // Monday
    expect(isoWeekday('2026-12-06')).toBe(7); // Sunday
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('parses times of day', () => {
    expect(parseTimeOfDay('09:30')).toBe(570);
    expect(parseTimeOfDay('18:00:00')).toBe(1080);
  });

  it('validates local dates', () => {
    expect(isValidLocalDate('2026-02-28')).toBe(true);
    expect(isValidLocalDate('2026-02-30')).toBe(false);
    expect(isValidLocalDate('26-2-1')).toBe(false);
  });
});

describe('localDayRange', () => {
  it('runs from local midnight to the next', () => {
    expect(localDayRange('2026-12-03', 'Asia/Karachi')).toEqual({
      startsAt: new Date('2026-12-02T19:00:00Z'),
      endsAt: new Date('2026-12-03T19:00:00Z'),
    });
  });

  it('is 25 hours long on the day clocks go back', () => {
    const { startsAt, endsAt } = localDayRange('2026-10-25', 'Europe/Berlin');
    expect((endsAt.getTime() - startsAt.getTime()) / 3_600_000).toBe(25);
  });
});

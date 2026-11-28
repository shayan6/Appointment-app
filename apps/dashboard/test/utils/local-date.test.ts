import { describe, expect, it } from 'vitest';
import { isLocalDate, localDateOf, shiftDate, todayIn } from '../../src/utils/local-date';

describe('local dates', () => {
  it("works out today at the business, not on the device's clock", () => {
    // 21:00 UTC on 30 Nov is already 1 Dec in Karachi (UTC+5), still 30 Nov in London.
    const instant = new Date('2026-11-30T21:00:00Z');
    expect(todayIn('Asia/Karachi', instant)).toBe('2026-12-01');
    expect(todayIn('Europe/London', instant)).toBe('2026-11-30');
    expect(localDateOf('2026-11-30T21:00:00Z', 'Asia/Karachi')).toBe('2026-12-01');
  });

  it('moves across months and years', () => {
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('accepts only real dates from the address bar', () => {
    expect(isLocalDate('2026-12-01')).toBe(true);
    expect(isLocalDate('2026-02-30')).toBe(false);
    expect(isLocalDate('tomorrow')).toBe(false);
    expect(isLocalDate(null)).toBe(false);
  });
});

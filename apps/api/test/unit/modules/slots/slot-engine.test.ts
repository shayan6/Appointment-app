import { describe, expect, it } from 'vitest';
import { localTimeToUtc } from '../../../../src/utils/time.js';
import { computeSlots, type SlotEngineInput } from '../../../../src/modules/slots/slot-engine.js';

const TZ = 'Asia/Karachi';
const MONDAY = '2026-11-30';
const TUESDAY = '2026-12-01';

function at(date: string, time: string): Date {
  const [h, m] = time.split(':').map(Number);
  return localTimeToUtc(date, (h ?? 0) * 60 + (m ?? 0), TZ);
}

function input(overrides: Partial<SlotEngineInput> = {}): SlotEngineInput {
  return {
    fromDate: MONDAY,
    days: 1,
    timeZone: TZ,
    // Monday 09:00–12:00 and 13:00–14:00 (lunch break 12–13)
    openingHours: [
      { weekday: 1, opensAtMinute: 9 * 60, closesAtMinute: 12 * 60 },
      { weekday: 1, opensAtMinute: 13 * 60, closesAtMinute: 14 * 60 },
    ],
    timeOff: [],
    busy: [],
    durationMinutes: 30,
    stepMinutes: 30,
    minNoticeMinutes: 0,
    now: new Date('2026-11-01T00:00:00Z'),
    ...overrides,
  };
}

function startTimes(days: ReturnType<typeof computeSlots>, onlyAvailable = false): string[] {
  return days.flatMap((day) =>
    day.slots
      .filter((slot) => !onlyAvailable || slot.isAvailable)
      .map((slot) =>
        slot.startsAt.toLocaleTimeString('en-GB', {
          timeZone: TZ,
          hour: '2-digit',
          minute: '2-digit',
        }),
      ),
  );
}

describe('computeSlots', () => {
  it('steps through opening hours and skips the break', () => {
    expect(startTimes(computeSlots(input()))).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '10:30',
      '11:00',
      '11:30',
      '13:00',
      '13:30',
    ]);
  });

  it('only offers start times where the whole service fits before closing', () => {
    const slots = computeSlots(input({ durationMinutes: 45, stepMinutes: 15 }));
    // 09:00–12:00 → last start 11:15; 13:00–14:00 → last start 13:15
    expect(startTimes(slots).slice(-4)).toEqual(['11:00', '11:15', '13:00', '13:15']);
  });

  it('returns no slots on closed days', () => {
    expect(computeSlots(input({ fromDate: TUESDAY }))[0]?.slots).toEqual([]);
  });

  it('marks times overlapping a booking as unavailable, without hiding them', () => {
    const slots = computeSlots(
      input({ busy: [{ startsAt: at(MONDAY, '10:00'), endsAt: at(MONDAY, '10:45') }] }),
    );
    expect(startTimes(slots)).toContain('10:00');
    expect(startTimes(slots, true)).not.toContain('10:00');
    expect(startTimes(slots, true)).not.toContain('10:30');
    expect(startTimes(slots, true)).toContain('11:00');
  });

  it('treats back-to-back bookings as not overlapping', () => {
    const slots = computeSlots(
      input({ busy: [{ startsAt: at(MONDAY, '09:00'), endsAt: at(MONDAY, '09:30') }] }),
    );
    expect(startTimes(slots, true)[0]).toBe('09:30');
  });

  it('leaves out times during time off', () => {
    const slots = computeSlots(
      input({ timeOff: [{ startsAt: at(MONDAY, '09:00'), endsAt: at(MONDAY, '11:00') }] }),
    );
    expect(startTimes(slots)).toEqual(['11:00', '11:30', '13:00', '13:30']);
  });

  it('leaves out past times and times inside the minimum notice', () => {
    const slots = computeSlots(input({ now: at(MONDAY, '10:10'), minNoticeMinutes: 60 }));
    expect(startTimes(slots)).toEqual(['11:30', '13:00', '13:30']);
  });

  it('keeps an open day open even when all its times have passed', () => {
    const [day] = computeSlots(input({ now: at(MONDAY, '23:00') }));
    expect(day?.slots).toEqual([]);
    expect(day?.isClosed).toBe(false);
  });

  it('covers several days, one entry per day', () => {
    const days = computeSlots(input({ days: 3 }));
    expect(days.map((day) => day.date)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02']);
    expect(days.map((day) => day.slots.length)).toEqual([8, 0, 0]);
    expect(days.map((day) => day.isClosed)).toEqual([false, true, true]);
  });

  it('keeps local opening times on the day daylight saving starts', () => {
    // Tallinn moves from UTC+2 to UTC+3 on Sunday 29 March 2026
    const days = computeSlots(
      input({
        fromDate: '2026-03-29',
        timeZone: 'Europe/Tallinn',
        openingHours: [{ weekday: 7, opensAtMinute: 9 * 60, closesAtMinute: 10 * 60 }],
        now: new Date('2026-03-01T00:00:00Z'),
      }),
    );
    expect(days[0]?.slots.map((slot) => slot.startsAt.toISOString())).toEqual([
      '2026-03-29T06:00:00.000Z',
      '2026-03-29T06:30:00.000Z',
    ]);
  });
});

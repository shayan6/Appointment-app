import {
  addDays,
  addMinutes,
  isoWeekday,
  localTimeToUtc,
  type LocalDate,
} from '../../utils/time.js';

/**
 * Works out the bookable start times for a service over a range of days.
 * Pure: no database, no clock. Everything it needs is passed in, which keeps
 * the scheduling rules easy to test.
 *
 * Rules:
 * - Start times step through each opening interval (09:00, 09:15, ...) and the
 *   whole service must fit before the interval closes.
 * - Times in the past, or sooner than the minimum notice, are left out.
 * - Times during time off (holidays, closures) are left out.
 * - Times overlapping an existing booking or hold are included but marked
 *   unavailable, so the booking app can show them crossed out.
 */

export type OpeningInterval = {
  /** ISO weekday: 1 = Monday ... 7 = Sunday */
  weekday: number;
  /** Minutes after local midnight */
  opensAtMinute: number;
  closesAtMinute: number;
};

export type TimeRange = { startsAt: Date; endsAt: Date };

export type SlotEngineInput = {
  fromDate: LocalDate;
  days: number;
  timeZone: string;
  openingHours: OpeningInterval[];
  timeOff: TimeRange[];
  busy: TimeRange[];
  durationMinutes: number;
  stepMinutes: number;
  minNoticeMinutes: number;
  now: Date;
};

export type Slot = { startsAt: Date; endsAt: Date; isAvailable: boolean };

/** `isClosed`: no opening hours that day. An open day can still have no slots (all past). */
export type DaySlots = { date: LocalDate; isClosed: boolean; slots: Slot[] };

export function computeSlots(input: SlotEngineInput): DaySlots[] {
  const earliestStart = addMinutes(input.now, input.minNoticeMinutes);
  const result: DaySlots[] = [];

  for (let i = 0; i < input.days; i++) {
    const date = addDays(input.fromDate, i);
    const intervals = input.openingHours
      .filter((interval) => interval.weekday === isoWeekday(date))
      .sort((a, b) => a.opensAtMinute - b.opensAtMinute);

    const slots: Slot[] = [];
    for (const interval of intervals) {
      const lastStart = interval.closesAtMinute - input.durationMinutes;
      for (let minute = interval.opensAtMinute; minute <= lastStart; minute += input.stepMinutes) {
        const startsAt = localTimeToUtc(date, minute, input.timeZone);
        const slot = { startsAt, endsAt: addMinutes(startsAt, input.durationMinutes) };

        if (startsAt < earliestStart) continue;
        if (input.timeOff.some((off) => overlaps(slot, off))) continue;

        slots.push({ ...slot, isAvailable: !input.busy.some((busy) => overlaps(slot, busy)) });
      }
    }
    result.push({ date, isClosed: intervals.length === 0, slots });
  }

  return result;
}

/** Half-open ranges [start, end): back-to-back appointments don't overlap. */
export function overlaps(a: TimeRange, b: TimeRange): boolean {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}

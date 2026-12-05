/**
 * Time-zone helpers built on Intl (no date library needed).
 *
 * Businesses think in local dates and clock times ("Monday 09:00 in Karachi");
 * the database stores exact instants (UTC). These helpers convert between the two,
 * including for time zones with daylight saving time.
 */

/** A calendar date in a business's local time: "2026-12-01". */
export type LocalDate = string;

const MINUTE_MS = 60_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

type ZonedParts = { year: number; month: number; day: number; minuteOfDay: number };

/** The local calendar date and clock time of an instant in a time zone. */
function zonedParts(instant: Date, timeZone: string): ZonedParts & { second: number } {
  const parts: Record<string, number> = {};
  for (const part of formatterFor(timeZone).formatToParts(instant)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year ?? 0,
    month: parts.month ?? 0,
    day: parts.day ?? 0,
    minuteOfDay: (parts.hour ?? 0) * 60 + (parts.minute ?? 0),
    second: parts.second ?? 0,
  };
}

/** How many minutes the time zone is ahead of UTC at that instant (Karachi: 300). */
export function timeZoneOffsetMinutes(instant: Date, timeZone: string): number {
  const p = zonedParts(instant, timeZone);
  const asIfUtc = Date.UTC(p.year, p.month - 1, p.day, 0, p.minuteOfDay, p.second);
  const wholeSeconds = Math.floor(instant.getTime() / 1000) * 1000;
  return Math.round((asIfUtc - wholeSeconds) / MINUTE_MS);
}

/**
 * The exact instant of a local date and clock time in a time zone.
 * `minuteOfDay` is minutes after local midnight (09:30 = 570).
 *
 * Daylight saving time, same rules as JavaScript's own Date and Temporal ("compatible"):
 * - a clock time that doesn't exist (clocks go forward) moves forward by the gap:
 *   03:30 on a 03:00→04:00 night becomes 04:30;
 * - a clock time that happens twice (clocks go back) resolves to the first occurrence.
 */
export function localTimeToUtc(date: LocalDate, minuteOfDay: number, timeZone: string): Date {
  const [year, month, day] = parseLocalDate(date);
  const asIfUtc = Date.UTC(year, month - 1, day, 0, minuteOfDay);
  const HALF_DAY_MS = 12 * 60 * MINUTE_MS;

  // Offsets just before and after this day cover any single DST change around it.
  const offsetBefore = timeZoneOffsetMinutes(new Date(asIfUtc - HALF_DAY_MS), timeZone);
  const offsetAfter = timeZoneOffsetMinutes(new Date(asIfUtc + HALF_DAY_MS), timeZone);
  const withBefore = asIfUtc - offsetBefore * MINUTE_MS;
  const withAfter = asIfUtc - offsetAfter * MINUTE_MS;
  const isBeforeValid = timeZoneOffsetMinutes(new Date(withBefore), timeZone) === offsetBefore;
  const isAfterValid = timeZoneOffsetMinutes(new Date(withAfter), timeZone) === offsetAfter;

  if (isBeforeValid && isAfterValid) return new Date(Math.min(withBefore, withAfter));
  if (isAfterValid) return new Date(withAfter);
  // Valid with the earlier offset, or a skipped time (moves forward by the gap).
  return new Date(withBefore);
}

/** The local calendar date of an instant in a time zone. */
export function localDateOf(instant: Date, timeZone: string): LocalDate {
  const p = zonedParts(instant, timeZone);
  return formatLocalDate(p.year, p.month, p.day);
}

/** The local date and minute of the day of an instant: 09:30 on 2026-12-01 → { date, minuteOfDay: 570 } */
export function localDateTimeOf(
  instant: Date,
  timeZone: string,
): { date: LocalDate; minuteOfDay: number } {
  const p = zonedParts(instant, timeZone);
  return { date: formatLocalDate(p.year, p.month, p.day), minuteOfDay: p.minuteOfDay };
}

/** "HH:MM" for a minute of the day: 570 → "09:30", 1440 → "24:00" */
export function formatTimeOfDay(minuteOfDay: number): string {
  const hours = Math.floor(minuteOfDay / 60);
  const minutes = minuteOfDay % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** ISO weekday of a local date: 1 = Monday ... 7 = Sunday. */
export function isoWeekday(date: LocalDate): number {
  const [year, month, day] = parseLocalDate(date);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return weekday === 0 ? 7 : weekday;
}

export function addDays(date: LocalDate, days: number): LocalDate {
  const [year, month, day] = parseLocalDate(date);
  const result = new Date(Date.UTC(year, month - 1, day + days));
  return formatLocalDate(result.getUTCFullYear(), result.getUTCMonth() + 1, result.getUTCDate());
}

/** A whole local day as instants: from its midnight to the next (23 or 25 hours on DST days). */
export function localDayRange(date: LocalDate, timeZone: string): { startsAt: Date; endsAt: Date } {
  return {
    startsAt: localTimeToUtc(date, 0, timeZone),
    endsAt: localTimeToUtc(addDays(date, 1), 0, timeZone),
  };
}

export function addMinutes(instant: Date, minutes: number): Date {
  return new Date(instant.getTime() + minutes * MINUTE_MS);
}

/** "09:30" or "09:30:00" → 570 */
export function parseTimeOfDay(time: string): number {
  const match = /^(\d{2}):(\d{2})(?::\d{2})?$/.exec(time);
  if (!match) throw new Error(`Invalid time of day: ${time}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isValidLocalDate(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const [year, month, day] = parseLocalDate(date);
  const check = new Date(Date.UTC(year, month - 1, day));
  return check.getUTCMonth() === month - 1 && check.getUTCDate() === day;
}

function parseLocalDate(date: LocalDate): [number, number, number] {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) throw new Error(`Invalid date: ${date}`);
  return [year, month, day];
}

function formatLocalDate(year: number, month: number, day: number): LocalDate {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

import dayjs, { type Dayjs } from 'dayjs';
import type { OpeningHoursDay, OpeningHoursRequest } from '@appt/shared';

export const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

/** One weekday in the opening-hours form, Monday first. */
export interface OpeningHoursFormDay {
  isOpen: boolean;
  /** Each a [from, to] pair from TimePicker.RangePicker */
  ranges: [Dayjs, Dayjs][];
}

/**
 * The time pickers can't show 24:00, so "open until midnight" is shown as 23:59
 * and saved as 24:00 again.
 */
const MIDNIGHT = '24:00';
const LAST_MINUTE = '23:59';

/** "09:30" as a time for the pickers (today's date; only the time matters). */
export function timeOfDay(time: string): Dayjs {
  const [hours, minutes] = (time === MIDNIGHT ? LAST_MINUTE : time).split(':').map(Number);
  return dayjs()
    .hour(hours ?? 0)
    .minute(minutes ?? 0)
    .second(0)
    .millisecond(0);
}

function fromDayjs(time: Dayjs, isClosing: boolean): string {
  const value = time.format('HH:mm');
  return isClosing && value === LAST_MINUTE ? MIDNIGHT : value;
}

/** API week → form values. A closed day keeps one default range ready for when it's opened. */
export function toFormDays(days: OpeningHoursDay[]): OpeningHoursFormDay[] {
  return [1, 2, 3, 4, 5, 6, 7].map((weekday) => {
    const intervals = days.find((day) => day.weekday === weekday)?.intervals ?? [];
    return {
      isOpen: intervals.length > 0,
      ranges:
        intervals.length > 0
          ? intervals.map((i): [Dayjs, Dayjs] => [timeOfDay(i.opensAt), timeOfDay(i.closesAt)])
          : [[timeOfDay('09:00'), timeOfDay('17:00')]],
    };
  });
}

/**
 * Form values → the week for PUT /opening-hours. Closed days have no intervals.
 * The weekday comes from each day's position (Monday first): antd's form only returns
 * values of fields on screen.
 */
export function toOpeningHoursRequest(days: OpeningHoursFormDay[]): OpeningHoursRequest {
  return {
    days: days.map((day, index) => ({
      weekday: index + 1,
      intervals: day.isOpen
        ? day.ranges
            .filter((range) => range?.[0] && range[1])
            .map(([from, to]) => ({
              opensAt: fromDayjs(from, false),
              closesAt: fromDayjs(to, true),
            }))
        : [],
    })),
  };
}

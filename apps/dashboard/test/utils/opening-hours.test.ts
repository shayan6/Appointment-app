import { describe, expect, it } from 'vitest';
import { toFormDays, toOpeningHoursRequest } from '../../src/utils/opening-hours';

describe('opening hours form values', () => {
  it('round-trips a week with a lunch break, a closed day and midnight closing', () => {
    const week = [
      {
        weekday: 1,
        intervals: [
          { opensAt: '09:00', closesAt: '13:00' },
          { opensAt: '14:00', closesAt: '18:00' },
        ],
      },
      { weekday: 2, intervals: [{ opensAt: '18:00', closesAt: '24:00' }] },
      { weekday: 3, intervals: [] },
      { weekday: 4, intervals: [] },
      { weekday: 5, intervals: [] },
      { weekday: 6, intervals: [] },
      { weekday: 7, intervals: [] },
    ];
    const formDays = toFormDays(week);
    expect(formDays[0]?.isOpen).toBe(true);
    expect(formDays[0]?.ranges).toHaveLength(2);
    // Pickers can't show 24:00; it's 23:59 in the form
    expect(formDays[1]?.ranges[0]?.[1].format('HH:mm')).toBe('23:59');
    // A closed day is ready with 09:00–17:00 for when it's switched on
    expect(formDays[2]?.isOpen).toBe(false);
    expect(formDays[2]?.ranges[0]?.map((t) => t.format('HH:mm'))).toEqual(['09:00', '17:00']);

    expect(toOpeningHoursRequest(formDays)).toEqual({ days: week });
  });

  it('works with what the form submits: open state and ranges only, in weekday order', () => {
    const submitted = toFormDays([]).map((day, index) => ({ ...day, isOpen: index < 5 }));
    const request = toOpeningHoursRequest(submitted);
    expect(request.days.map((day) => day.weekday)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(request.days[4]?.intervals).toEqual([{ opensAt: '09:00', closesAt: '17:00' }]);
    expect(request.days[5]?.intervals).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import { BookingTimeSlots } from '../../../../src/components/booking/time-slots/BookingTimeSlots';
import { renderInLanguage } from '../../../render';
import { TIME_ZONE, slot } from '../fixtures';

describe('BookingTimeSlots', () => {
  it("groups times by part of day, in the business's time zone", () => {
    const html = renderInLanguage(
      'en',
      <BookingTimeSlots
        slots={[slot('04:00'), slot('09:30')]}
        timeZone={TIME_ZONE}
        selectedStartsAt={null}
        onSelect={() => {}}
      />,
    );
    expect(html).toContain('Morning');
    expect(html).toContain('9:00 am');
    expect(html).toContain('Afternoon');
    expect(html).toContain('2:30 pm');
    expect(html).not.toContain('Evening');
  });

  it('crosses out and disables taken times, and says so to screen readers', () => {
    const html = renderInLanguage(
      'en',
      <BookingTimeSlots
        slots={[slot('04:00'), slot('04:30', false)]}
        timeZone={TIME_ZONE}
        selectedStartsAt={slot('04:00').startsAt}
        onSelect={() => {}}
      />,
    );
    expect(html).toContain('aria-label="9:30 am, taken"');
    expect(html.match(/disabled=""/g)?.length).toBe(1);
    expect(html.match(/aria-checked="true"/g)?.length).toBe(1);
  });
});

import { describe, expect, it } from 'vitest';
import type { SlotDay } from '@appt/shared';
import { BookingDayStrip } from '../../../../src/components/booking/day-strip/BookingDayStrip';
import { renderInLanguage } from '../../../render';
import { slot } from '../fixtures';

const days: SlotDay[] = [
  { date: '2026-11-30', isClosed: false, slots: [slot('04:00'), slot('04:30', false)] },
  { date: '2026-12-01', isClosed: true, slots: [] },
  { date: '2026-12-02', isClosed: false, slots: [slot('04:00', false)] },
];

describe('BookingDayStrip', () => {
  it('labels today and tomorrow, and says how many times are free, closed or none left', () => {
    const html = renderInLanguage(
      'en',
      <BookingDayStrip days={days} selectedDate="2026-11-30" onSelect={() => {}} />,
    );
    expect(html).toContain('Today');
    expect(html).toContain('Tomorrow');
    expect(html).toContain('30 Nov');
    expect(html).toContain('1 free');
    expect(html).toContain('Closed');
    expect(html).toContain('No times left');
  });

  it('disables days without free times', () => {
    const html = renderInLanguage(
      'en',
      <BookingDayStrip days={days} selectedDate={null} onSelect={() => {}} />,
    );
    expect(html.match(/disabled=""/g)?.length).toBe(2);
  });

  it('shows the days in Urdu', () => {
    const html = renderInLanguage(
      'ur',
      <BookingDayStrip days={days} selectedDate={null} onSelect={() => {}} />,
    );
    expect(html).toContain('آج');
    expect(html).toContain('30 نومبر');
    expect(html).toContain('بند');
  });
});

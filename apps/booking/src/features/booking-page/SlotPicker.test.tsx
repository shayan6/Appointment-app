import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PublicSlot, SlotDay } from '@appt/shared';
import { I18nProvider } from '../../i18n/I18nProvider';
import type { Language } from '../../i18n/languages';
import { DayStrip } from './DayStrip';
import { TimeSlots } from './TimeSlots';

const TZ = 'Asia/Karachi'; // UTC+5

function slot(utcTime: string, isAvailable = true): PublicSlot {
  const startsAt = `2026-11-30T${utcTime}:00.000Z`;
  return { startsAt, endsAt: startsAt, isAvailable };
}

// Non-breaking (U+00A0) and narrow non-breaking (U+202F) spaces, as Intl puts in times.
const SPECIAL_SPACES = new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'g');

function render(language: Language, node: ReactNode): string {
  return renderToStaticMarkup(
    <I18nProvider initialLanguage={language}>{node}</I18nProvider>,
  ).replace(SPECIAL_SPACES, ' ');
}

const days: SlotDay[] = [
  { date: '2026-11-30', isClosed: false, slots: [slot('04:00'), slot('04:30', false)] },
  { date: '2026-12-01', isClosed: true, slots: [] },
  { date: '2026-12-02', isClosed: false, slots: [slot('04:00', false)] },
];

describe('DayStrip', () => {
  it('labels today and tomorrow, and says how many times are free, closed or none left', () => {
    const html = render(
      'en',
      <DayStrip days={days} selectedDate="2026-11-30" onSelect={() => {}} />,
    );
    expect(html).toContain('Today');
    expect(html).toContain('Tomorrow');
    expect(html).toContain('30 Nov');
    expect(html).toContain('1 free');
    expect(html).toContain('Closed');
    expect(html).toContain('No times left');
  });

  it('disables days without free times', () => {
    const html = render('en', <DayStrip days={days} selectedDate={null} onSelect={() => {}} />);
    expect(html.match(/disabled=""/g)?.length).toBe(2);
  });

  it('shows the days in Urdu', () => {
    const html = render('ur', <DayStrip days={days} selectedDate={null} onSelect={() => {}} />);
    expect(html).toContain('آج');
    expect(html).toContain('30 نومبر');
    expect(html).toContain('بند');
  });
});

describe('TimeSlots', () => {
  it("groups times by part of day, in the business's time zone", () => {
    const html = render(
      'en',
      <TimeSlots
        slots={[slot('04:00'), slot('09:30')]}
        timeZone={TZ}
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
    const html = render(
      'en',
      <TimeSlots
        slots={[slot('04:00'), slot('04:30', false)]}
        timeZone={TZ}
        selectedStartsAt={slot('04:00').startsAt}
        onSelect={() => {}}
      />,
    );
    expect(html).toContain('aria-label="9:30 am, taken"');
    expect(html.match(/disabled=""/g)?.length).toBe(1);
    expect(html.match(/aria-checked="true"/g)?.length).toBe(1);
  });
});

import { describe, expect, it } from 'vitest';
import { OpeningHoursForm } from '../../../../src/components/opening-hours/form/OpeningHoursForm';
import { toFormDays } from '../../../../src/utils/opening-hours';
import { render } from '../../../render';

describe('OpeningHoursForm', () => {
  it('shows each weekday, its times, and Closed for closed days', () => {
    const days = toFormDays([
      {
        weekday: 1,
        intervals: [
          { opensAt: '09:00', closesAt: '13:00' },
          { opensAt: '14:00', closesAt: '18:00' },
        ],
      },
    ]);
    const html = render(<OpeningHoursForm initialDays={days} isSaving={false} onSave={() => {}} />);
    for (const day of ['Monday', 'Tuesday', 'Sunday']) expect(html).toContain(day);
    expect(html).toContain('value="09:00"');
    expect(html).toContain('value="18:00"');
    expect(html.match(/Closed/g)).toHaveLength(6);
    expect(html).toContain('Copy Monday to all days');
  });
});

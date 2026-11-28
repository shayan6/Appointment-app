import { describe, expect, it } from 'vitest';
import { DaysOffTable } from '../../../../src/components/days-off/table/DaysOffTable';
import { render } from '../../../render';

describe('DaysOffTable', () => {
  it('shows single days and ranges, with the reason', () => {
    const html = render(
      <DaysOffTable
        isLoading={false}
        onDelete={() => {}}
        daysOff={[
          {
            id: '00000000-0000-4000-8000-000000000031',
            startDate: '2026-12-25',
            endDate: '2026-12-25',
            reason: 'Christmas',
          },
          {
            id: '00000000-0000-4000-8000-000000000032',
            startDate: '2027-03-20',
            endDate: '2027-03-22',
            reason: null,
          },
        ]}
      />,
    );
    expect(html).toContain('Fri, 25 Dec 2026');
    expect(html).toContain('Christmas');
    expect(html).toContain('Sat, 20 Mar 2027 – Mon, 22 Mar 2027');
  });
});

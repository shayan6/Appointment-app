import { describe, expect, it } from 'vitest';
import { UiBookingConflicts } from '../../../../src/components/ui/booking-conflicts/UiBookingConflicts';
import { plain, render } from '../../../render';

const conflict = {
  appointmentId: '00000000-0000-4000-8000-000000000021',
  refCode: 'K7P-4QX',
  startsAt: '2026-12-01T05:00:00.000Z',
  endsAt: '2026-12-01T05:30:00.000Z',
  customerName: 'Ayesha Khan',
  serviceName: 'Haircut',
};

describe('UiBookingConflicts', () => {
  it('lists bookings outside the hours, in the business time zone', () => {
    const html = plain(
      render(<UiBookingConflicts conflicts={[conflict]} timeZone="Asia/Karachi" />),
    );
    expect(html).toContain('1 booking is outside your opening hours');
    expect(html).toContain('Tue, 1 Dec, 10:00 am');
    expect(html).toContain('Ayesha Khan');
    expect(html).toContain('K7P-4QX');
    expect(html).toContain('still booked');
  });

  it('shows nothing when every booking fits', () => {
    expect(render(<UiBookingConflicts conflicts={[]} timeZone="Asia/Karachi" />)).toBe('');
  });
});

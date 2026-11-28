import { describe, expect, it } from 'vitest';
import { AppointmentsTable } from '../../../../src/components/appointments/table/AppointmentsTable';
import { plain, render } from '../../../render';
import { appointmentDetail } from '../fixtures';

describe('AppointmentsTable', () => {
  it('shows each appointment with time, customer, service and status', () => {
    const html = plain(
      render(
        <AppointmentsTable
          appointments={[
            appointmentDetail(),
            appointmentDetail({
              id: '00000000-0000-4000-8000-000000000102',
              refCode: 'M2N-8RT',
              startsAt: '2026-12-01T06:00:00.000Z',
              endsAt: '2026-12-01T06:30:00.000Z',
              status: 'cancelled',
              customer: {
                id: '00000000-0000-4000-8000-000000000302',
                name: 'Bilal Ahmed',
                phone: '+923211234567',
              },
              reminders: [],
            }),
          ]}
          timeZone="Asia/Karachi"
          isLoading={false}
          onOpen={() => {}}
        />,
      ),
    );
    expect(html).toContain('10:00 am');
    expect(html).toContain('to 10:30 am');
    expect(html).toContain('Ayesha Khan');
    expect(html).toContain('0300 1234567');
    expect(html).toContain('Consultation');
    expect(html).toContain('K7P-4QX');
    expect(html).toContain('Booked');
    // The reminders column appears on wider screens only, so it isn't in this server render.
    // A cancelled appointment stays on the list, greyed out.
    expect(html).toContain('Cancelled');
    expect(html).toContain('is-cancelled');
  });

  it('says when the day is empty', () => {
    const html = render(
      <AppointmentsTable
        appointments={[]}
        timeZone="Asia/Karachi"
        isLoading={false}
        onOpen={() => {}}
      />,
    );
    expect(html).toContain('No appointments on this day.');
  });
});

import { describe, expect, it } from 'vitest';
import { CustomersDetails } from '../../../../src/components/customers/details/CustomersDetails';
import { plain, render } from '../../../render';
import { appointmentDetail } from '../../appointments/fixtures';

describe('CustomersDetails', () => {
  it('splits upcoming from past appointments, each linking to its day', () => {
    const future = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const upcoming = appointmentDetail({
      id: '00000000-0000-4000-8000-000000000109',
      refCode: 'NEW-111',
      startsAt: future,
      endsAt: future,
    });
    const past = appointmentDetail({ status: 'completed' });

    const html = plain(
      render(
        <CustomersDetails
          detail={{
            customer: {
              id: past.customer.id,
              name: 'Ayesha Khan',
              phone: '+923001234567',
              appointmentCount: 2,
              lastVisitAt: past.startsAt,
              nextAppointmentAt: future,
            },
            timezone: 'Asia/Karachi',
            appointments: [upcoming, past],
          }}
        />,
      ),
    );
    const upcomingAt = html.indexOf('Upcoming');
    const pastAt = html.indexOf('Past and cancelled');
    expect(html.indexOf('NEW-111')).toBeGreaterThan(upcomingAt);
    expect(html.indexOf('NEW-111')).toBeLessThan(pastAt);
    expect(html.indexOf('K7P-4QX')).toBeGreaterThan(pastAt);
    expect(html).toContain(`/appointments?date=2026-12-01&amp;appointment=${past.id}`);
    expect(html).toContain('0300 1234567');
  });
});

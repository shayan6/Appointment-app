import { describe, expect, it } from 'vitest';
import { AppointmentsDetails } from '../../../../src/components/appointments/details/AppointmentsDetails';
import { plain, render } from '../../../render';
import { appointmentDetail } from '../fixtures';

function renderDetails(appointment = appointmentDetail()) {
  return plain(
    render(
      <AppointmentsDetails
        appointment={appointment}
        today="2026-11-28"
        busyAction={null}
        slotsRefreshKey={0}
        onStatusChange={() => {}}
        onReschedule={() => {}}
      />,
    ),
  );
}

describe('AppointmentsDetails', () => {
  it('shows the details, contact links and history', () => {
    const html = renderDetails(appointmentDetail({ notes: 'First visit' }));
    expect(html).toContain('Tue, 1 Dec 2026, 10:00 am – 10:30 am');
    expect(html).toContain('href="tel:+923001234567"');
    expect(html).toContain('href="https://wa.me/923001234567"');
    expect(html).toContain('Rs 2,000');
    expect(html).toContain('First visit');
    expect(html).toContain('The customer chose this time');
    expect(html).toContain('Booked by the customer');
  });

  it('offers reschedule and cancel before the appointment, not completed or no-show', () => {
    // Starts in the future, whenever the test runs.
    const startsAt = new Date(Date.now() + 86_400_000).toISOString();
    const html = renderDetails(appointmentDetail({ startsAt, endsAt: startsAt }));
    expect(html).toContain('Reschedule');
    expect(html).toContain('Cancel appointment');
    expect(html).not.toContain('Mark completed');
    expect(html).not.toContain('Mark no-show');
  });

  it('offers completed and no-show once it has started', () => {
    const startsAt = new Date(Date.now() - 600_000).toISOString();
    const html = renderDetails(appointmentDetail({ startsAt, endsAt: startsAt }));
    expect(html).toContain('Mark completed');
    expect(html).toContain('Mark no-show');
  });

  it('offers nothing for a cancelled appointment, and shows why it was cancelled', () => {
    const html = renderDetails(
      appointmentDetail({ status: 'cancelled', cancelReason: 'Doctor unavailable' }),
    );
    expect(html).toContain('Doctor unavailable');
    expect(html).not.toContain('Reschedule');
    expect(html).not.toContain('Mark completed');
    expect(html).not.toContain('Cancel appointment');
  });
});

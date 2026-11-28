import { describe, expect, it } from 'vitest';
import { toManualBooking } from '../../../../src/components/appointments/booking-drawer/AppointmentsBookingDrawer';

describe('toManualBooking', () => {
  it('turns the form into the API request, trimming text and dropping empty notes', () => {
    expect(
      toManualBooking({
        serviceId: '00000000-0000-4000-8000-000000000201',
        startsAt: '2026-12-01T05:00:00.000Z',
        phone: ' 0300 1234567 ',
        name: ' Ayesha Khan ',
        reminderChannels: ['whatsapp'],
        notes: '   ',
      }),
    ).toEqual({
      serviceId: '00000000-0000-4000-8000-000000000201',
      startsAt: '2026-12-01T05:00:00.000Z',
      phone: '0300 1234567',
      name: 'Ayesha Khan',
      reminderChannels: ['whatsapp'],
      notes: null,
    });
  });
});

import type { AppointmentDetail } from '@appt/shared';

/** Tue 1 Dec 2026, 10:00–10:30 in Karachi: Ayesha's consultation, booked by her online. */
export function appointmentDetail(overrides: Partial<AppointmentDetail> = {}): AppointmentDetail {
  return {
    id: '00000000-0000-4000-8000-000000000101',
    refCode: 'K7P-4QX',
    startsAt: '2026-12-01T05:00:00.000Z',
    endsAt: '2026-12-01T05:30:00.000Z',
    status: 'confirmed',
    service: { id: '00000000-0000-4000-8000-000000000201', name: 'Consultation' },
    customer: {
      id: '00000000-0000-4000-8000-000000000301',
      name: 'Ayesha Khan',
      phone: '+923001234567',
    },
    price: { amountMinor: 200000, currency: 'PKR' },
    notes: null,
    cancelReason: null,
    reminders: [{ channel: 'whatsapp', status: null }],
    timezone: 'Asia/Karachi',
    bookedAt: '2026-11-28T09:00:00.000Z',
    history: [
      {
        type: 'held',
        actor: 'customer',
        actorName: null,
        at: '2026-11-28T08:59:00.000Z',
        data: null,
      },
      {
        type: 'confirmed',
        actor: 'customer',
        actorName: null,
        at: '2026-11-28T09:00:00.000Z',
        data: null,
      },
    ],
    ...overrides,
  };
}

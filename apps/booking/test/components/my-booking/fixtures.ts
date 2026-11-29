import type { MyBookingResponse } from '@appt/shared';
import { business, chosen, service } from '../booking/fixtures';

/** Ayesha's haircut, 10:00 am on Mon 30 Nov 2026 in Karachi, changeable until 8:00 am. */
export function myBooking(overrides: Partial<MyBookingResponse> = {}): MyBookingResponse {
  return {
    business: { ...business, phone: '+923001112223' },
    features: [],
    booking: {
      refCode: 'K7P-4QX',
      status: 'confirmed',
      startsAt: chosen.slot.startsAt,
      endsAt: chosen.slot.endsAt,
      service,
      customerName: 'Ayesha Khan',
      phone: '+923001234567',
      reminderChannels: ['whatsapp', 'sms'],
      notes: null,
    },
    changeableUntil: '2026-11-30T03:00:00.000Z',
    canChange: true,
    ...overrides,
  };
}

/** Sunday 29 Nov 2026, the day before the booking. */
export const DAY_BEFORE = new Date('2026-11-29T10:00:00Z');

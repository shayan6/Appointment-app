import type { PublicBusiness, PublicService, PublicSlot } from '@appt/shared';
import type { ChosenSlot } from '../../../src/components/booking/date-time-step/BookingDateTimeStep';
import type { ContactDetails } from '../../../src/utils/contact-details';

/** Test data shared by the booking page's component tests. */

export const TIME_ZONE = 'Asia/Karachi'; // UTC+5

export const business: PublicBusiness = {
  slug: 'demo',
  name: 'Demo Salon',
  logoUrl: null,
  address: 'Shop 4, Main Road',
  phone: null,
  timezone: TIME_ZONE,
};

export const service: PublicService = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Haircut',
  description: null,
  durationMinutes: 30,
  price: { amountMinor: 150000, currency: 'PKR' },
};

/** A start time on Mon 30 Nov 2026, given in UTC ("04:00" is 9:00 am in Karachi). */
export function slot(utcTime: string, isAvailable = true): PublicSlot {
  const startsAt = `2026-11-30T${utcTime}:00.000Z`;
  return { startsAt, endsAt: startsAt, isAvailable };
}

/** 10:00 am on Mon 30 Nov in Karachi, for 30 minutes. */
export const chosen: ChosenSlot = {
  date: '2026-11-30',
  slot: {
    startsAt: '2026-11-30T05:00:00.000Z',
    endsAt: '2026-11-30T05:30:00.000Z',
    isAvailable: true,
  },
};

export const details: ContactDetails = {
  name: 'Ayesha Khan',
  phone: '+92 300 1234567',
  reminderChannels: ['whatsapp', 'sms'],
  notes: 'First visit',
};

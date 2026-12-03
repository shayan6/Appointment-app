import { describe, expect, it } from 'vitest';
import { confirmRequest } from '../src/booking';
import { manualBookingRequest } from '../src/appointments';

const confirm = { name: 'Ayesha Khan', phone: '03001234567' };
const manual = {
  serviceId: '00000000-0000-4000-8000-000000000000',
  startsAt: '2026-12-03T05:30:00.000Z',
  name: 'Bilal Ahmed',
  phone: '03211234567',
};

describe('message language on bookings', () => {
  it('is English when the booking app does not say', () => {
    expect(confirmRequest.parse(confirm).language).toBe('en');
  });

  it('is left to the business’s message language when the dashboard does not say', () => {
    expect(manualBookingRequest.parse(manual).language).toBeUndefined();
  });

  it('accepts Urdu', () => {
    expect(confirmRequest.parse({ ...confirm, language: 'ur' }).language).toBe('ur');
    expect(manualBookingRequest.parse({ ...manual, language: 'ur' }).language).toBe('ur');
  });

  it('refuses a language customers can’t get messages in', () => {
    expect(confirmRequest.safeParse({ ...confirm, language: 'fr' }).success).toBe(false);
    expect(manualBookingRequest.safeParse({ ...manual, language: 'UR' }).success).toBe(false);
  });
});

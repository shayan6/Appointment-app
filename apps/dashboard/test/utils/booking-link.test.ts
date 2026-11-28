import { describe, expect, it } from 'vitest';
import { bookingLink, whatsappShareLink } from '../../src/utils/booking-link';

describe('bookingLink', () => {
  it('builds the customer booking link for a business', () => {
    expect(bookingLink('city-clinic')).toBe('http://localhost:3000/b/city-clinic');
  });
});

describe('whatsappShareLink', () => {
  it('opens WhatsApp with the booking link ready to send', () => {
    const link = whatsappShareLink('City Clinic', 'http://localhost:3000/b/city-clinic');
    expect(link.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(link.split('text=')[1] ?? '')).toBe(
      'Book an appointment with City Clinic: http://localhost:3000/b/city-clinic',
    );
  });
});

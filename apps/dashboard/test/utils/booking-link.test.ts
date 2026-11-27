import { describe, expect, it } from 'vitest';
import { bookingLink } from '../../src/utils/booking-link';

describe('bookingLink', () => {
  it('builds the customer booking link for a business', () => {
    expect(bookingLink('city-clinic')).toBe('http://localhost:3000/b/city-clinic');
  });
});

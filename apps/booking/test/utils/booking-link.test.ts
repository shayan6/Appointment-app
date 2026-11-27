import { describe, expect, it } from 'vitest';
import { slugFromPath } from '../../src/utils/booking-link';

describe('slugFromPath', () => {
  it('reads the business slug from a booking link', () => {
    expect(slugFromPath('/b/demo')).toBe('demo');
    expect(slugFromPath('/b/city-clinic/')).toBe('city-clinic');
  });

  it('returns null for other paths', () => {
    expect(slugFromPath('/')).toBe(null);
    expect(slugFromPath('/b/')).toBe(null);
    expect(slugFromPath('/b/demo/booking/ABC-123')).toBe(null);
  });
});

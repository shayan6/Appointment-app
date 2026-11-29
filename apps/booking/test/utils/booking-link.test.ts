import { describe, expect, it } from 'vitest';
import {
  buildManageLink,
  manageLinkFromLocation,
  slugFromPath,
} from '../../src/utils/booking-link';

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

describe('manage links', () => {
  it('reads the reference and token from /m/:ref?t=', () => {
    expect(manageLinkFromLocation('/m/K7P-4QX', '?t=abc_123')).toEqual({
      ref: 'K7P-4QX',
      token: 'abc_123',
    });
    expect(manageLinkFromLocation('/m/K7P-4QX/', '?lang=ur&t=abc')).toEqual({
      ref: 'K7P-4QX',
      token: 'abc',
    });
  });

  it('needs both the reference and the token', () => {
    expect(manageLinkFromLocation('/m/K7P-4QX', '')).toBe(null);
    expect(manageLinkFromLocation('/m/', '?t=abc')).toBe(null);
    expect(manageLinkFromLocation('/b/demo', '?t=abc')).toBe(null);
  });

  it('builds a link that reads back the same', () => {
    const url = new URL(
      buildManageLink({ ref: 'K7P-4QX', token: 'a+b/c' }, 'https://book.example.pk'),
    );
    expect(url.origin + url.pathname).toBe('https://book.example.pk/m/K7P-4QX');
    expect(manageLinkFromLocation(url.pathname, url.search)).toEqual({
      ref: 'K7P-4QX',
      token: 'a+b/c',
    });
  });
});

import { describe, expect, it } from 'vitest';
import { detectLanguage } from '../../src/i18n/detect-language';

const none = { queryLanguage: null, storedLanguage: null, browserLanguages: [] };

describe('detectLanguage', () => {
  it('prefers the link, then the stored choice, then the browser', () => {
    expect(detectLanguage({ ...none, queryLanguage: 'ur', storedLanguage: 'en' })).toBe('ur');
    expect(detectLanguage({ ...none, storedLanguage: 'ur', browserLanguages: ['en'] })).toBe('ur');
    expect(detectLanguage({ ...none, browserLanguages: ['ur-PK', 'en'] })).toBe('ur');
  });

  it('ignores languages it does not support and falls back to English', () => {
    expect(detectLanguage({ ...none, queryLanguage: 'fr', browserLanguages: ['de-DE'] })).toBe(
      'en',
    );
  });
});

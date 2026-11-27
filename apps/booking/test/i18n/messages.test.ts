import { describe, expect, it } from 'vitest';
import { MESSAGES, translate } from '../../src/i18n/messages';

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? '').sort();
}

describe('messages', () => {
  it('has every text in Urdu, non-empty, with the same placeholders as English', () => {
    for (const [key, english] of Object.entries(MESSAGES.en)) {
      const urdu = MESSAGES.ur[key as keyof typeof MESSAGES.en];
      expect(urdu.trim().length > 0).toBe(true);
      expect(placeholders(urdu)).toEqual(placeholders(english));
    }
  });

  it('fills in placeholders', () => {
    expect(translate('en', 'steps.progress', { current: 1, total: 5 })).toBe('Step 1 of 5');
    expect(translate('ur', 'steps.progress', { current: 1, total: 5 })).toBe('مرحلہ 1 از 5');
  });
});

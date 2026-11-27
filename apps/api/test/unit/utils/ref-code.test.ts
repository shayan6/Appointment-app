import { describe, expect, it } from 'vitest';
import {
  REF_CODE_ALPHABET,
  generateRefCode,
  normalizeRefCode,
} from '../../../src/utils/ref-code.js';

describe('generateRefCode', () => {
  it('formats as XXX-XXX using only unambiguous characters', () => {
    for (let i = 0; i < 500; i++) {
      const code = generateRefCode();
      expect(code).toMatch(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
      for (const c of code.replace('-', '')) expect(REF_CODE_ALPHABET).toContain(c);
    }
  });
});

describe('normalizeRefCode', () => {
  it('accepts lower case and stray spaces', () => {
    expect(normalizeRefCode(' k7p 4qx ')).toBe('K7P-4QX');
  });

  it('rejects ambiguous characters and wrong lengths', () => {
    expect(normalizeRefCode('K0P-4QX')).toBeNull();
    expect(normalizeRefCode('K7P-4Q')).toBeNull();
  });
});

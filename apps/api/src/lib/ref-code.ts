import { randomInt } from 'node:crypto';

/**
 * Letters and digits without look-alikes (0/O, 1/I/L, U), so a reference read
 * out over the phone or copied from an SMS can't be mistaken.
 */
export const REF_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';

/** A booking reference such as "K7P-4QX" (about 730 million combinations). */
export function generateRefCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += REF_CODE_ALPHABET[randomInt(REF_CODE_ALPHABET.length)];
  return `${code.slice(0, 3)}-${code.slice(3)}`;
}

/** Normalises what a customer types ("k7p 4qx") to the stored form ("K7P-4QX"). */
export function normalizeRefCode(input: string): string | null {
  const raw = input.toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (raw.length !== 6 || [...raw].some((c) => !REF_CODE_ALPHABET.includes(c))) return null;
  return `${raw.slice(0, 3)}-${raw.slice(3)}`;
}

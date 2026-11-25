import { randomInt } from 'node:crypto';

/**
 * Crockford-style alphabet without 0/O, 1/I/L and U, so a reference read out
 * over the phone or typed from an SMS can't be confused.
 */
export const REF_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';

/** Human-friendly booking reference, e.g. "K7P-4QX". ~810M combinations at length 6. */
export function generateRefCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) code += REF_ALPHABET[randomInt(REF_ALPHABET.length)];
  const mid = Math.ceil(length / 2);
  return `${code.slice(0, mid)}-${code.slice(mid)}`;
}

/** Normalise user input ("k7p4qx", "K7P 4QX") to the stored format. */
export function normalizeRefCode(input: string): string | null {
  const raw = input.toUpperCase().replace(/[^0-9A-Z]/g, '');
  if (raw.length < 2 || [...raw].some((c) => !REF_ALPHABET.includes(c))) return null;
  const mid = Math.ceil(raw.length / 2);
  return `${raw.slice(0, mid)}-${raw.slice(mid)}`;
}

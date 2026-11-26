/**
 * Normalises a phone number to international format (+923001234567).
 * Accepts Pakistani local formats ("0300 1234567", "92-300-1234567") and any
 * international number starting with + or 00. Returns null if it can't be a phone number.
 */
export function normalizePhone(input: string): string | null {
  let digits = input.trim().replace(/[\s\-().]/g, '');
  if (digits.startsWith('00')) digits = `+${digits.slice(2)}`;

  if (digits.startsWith('+')) {
    return /^\+[1-9]\d{7,14}$/.test(digits) ? digits : null;
  }
  // Pakistan: 03XX XXXXXXX (mobile) → +92 3XX XXXXXXX
  if (/^03\d{9}$/.test(digits)) return `+92${digits.slice(1)}`;
  if (/^923\d{9}$/.test(digits)) return `+${digits}`;
  return null;
}

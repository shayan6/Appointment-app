import type { Money } from '@appt/shared';

/** "Rs 1,500"; "Free" for 0. */
export function formatPrice(price: Money): string {
  if (price.amountMinor === 0) return 'Free';
  const amount = price.amountMinor / 100;
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: price.currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** "45 min", "1 h", "1 h 30 min" */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${minutes} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${rest} min`;
}

/** "Tue, 1 Dec, 10:00 am" in the business's time zone. */
export function formatDateTime(isoInstant: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-PK', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(isoInstant));
}

/** "Tue, 1 Dec 2026" for a calendar date ("2026-12-01"), whatever the device's time zone. */
export function formatDate(localDate: string): string {
  const [year, month, day] = localDate.split('-').map(Number);
  return new Intl.DateTimeFormat('en-PK', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1, 12)));
}

/** Rupees as typed in a form → paisa for the API (1500 → 150000). */
export function rupeesToMinor(rupees: number): number {
  return Math.round(rupees * 100);
}

/** "10:15 am" in the business's time zone, whatever the device is set to. */
export function formatTime(isoInstant: string, timeZone: string): string {
  return new Intl.DateTimeFormat('en-PK', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(isoInstant));
}

/** "+923001234567" as "0300 1234567", the way people in Pakistan write it. Other numbers as given. */
export function formatPhone(e164: string): string {
  const match = /^\+92(3\d{2})(\d{7})$/.exec(e164);
  return match ? `0${match[1]} ${match[2]}` : e164;
}

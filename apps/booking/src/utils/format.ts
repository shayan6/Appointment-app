import type { Money } from '@appt/shared';
import type { MessageKey, MessageParams } from '../i18n/messages';

type Translate = (key: MessageKey, params?: MessageParams) => string;

/** "Rs 1,500"; "Free" for 0. Shows paisa only when there are any. */
export function formatPrice(price: Money, locale: string, t: Translate): string {
  if (price.amountMinor === 0) return t('service.free');
  const amount = price.amountMinor / 100;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: price.currency,
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** "45 min", "1 h", "1 h 30 min" (or the Urdu equivalents). */
export function formatDuration(minutes: number, t: Translate): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return t('service.minutes', { count: minutes });
  if (rest === 0) return t('service.hours', { count: hours });
  return t('service.hoursMinutes', { hours, minutes: rest });
}

/** "10:15 am" in the business's time zone, whatever the customer's device is set to. */
export function formatTime(isoInstant: string, locale: string, timeZone: string): string {
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit', timeZone }).format(
    new Date(isoInstant),
  );
}

/**
 * A calendar date ("2026-11-28") as "Sat, 28 Nov" (or "ہفتہ، 28 نومبر").
 * Formatted at noon UTC with timeZone UTC, so no time zone can shift it to another day.
 */
export function formatDate(
  localDate: string,
  locale: string,
  style: 'short' | 'long' = 'short',
): string {
  return formatDatePart(localDate, locale, { weekday: style, day: 'numeric', month: style });
}

/** "Sat" / "ہفتہ" for a calendar date. */
export function formatWeekday(localDate: string, locale: string): string {
  return formatDatePart(localDate, locale, { weekday: 'short' });
}

/** "28 Nov" / "28 نومبر" for a calendar date. */
export function formatDayMonth(localDate: string, locale: string): string {
  return formatDatePart(localDate, locale, { day: 'numeric', month: 'short' });
}

function formatDatePart(localDate: string, locale: string, options: Intl.DateTimeFormatOptions) {
  const [year, month, day] = localDate.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(
    new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1, 12)),
  );
}

const FIRST_STRONG_ISOLATE = String.fromCharCode(0x2068);
const POP_DIRECTIONAL_ISOLATE = String.fromCharCode(0x2069);

/**
 * Wraps text in invisible Unicode direction marks, like <bdi> does for elements.
 * Use it for times and other Latin text placed inside a translated sentence,
 * so "12:15 PM" doesn't become "PM 12:15" on the Urdu page.
 */
export function isolate(text: string): string {
  return `${FIRST_STRONG_ISOLATE}${text}${POP_DIRECTIONAL_ISOLATE}`;
}

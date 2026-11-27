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

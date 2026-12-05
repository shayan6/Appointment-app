import type { CustomerLanguage, ReminderSendTime } from '@appt/shared';

export const SEND_TIME_LABELS: Record<ReminderSendTime, string> = {
  day_before_18: '18:00 the day before',
  day_before_10: '10:00 the day before',
  '24_hours_before': '24 hours before',
};

/** The send times in the order they're offered: the default first. */
export const SEND_TIME_ORDER: ReminderSendTime[] = [
  'day_before_18',
  'day_before_10',
  '24_hours_before',
];

/** Each language named in English and in itself. */
export const LANGUAGE_LABELS: Record<CustomerLanguage, string> = {
  en: 'English',
  ur: 'Urdu (اردو)',
};

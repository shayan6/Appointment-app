import { z } from 'zod';

/**
 * Every feature that can be switched on or off per business.
 * The code says which features exist; the database says who has them.
 * Adding one: add the key here + a migration inserting it into `features`.
 * Keys are never renamed. See docs/FEATURE_FLAGS.md.
 */
export const FeatureKeys = {
  remindersWhatsapp: 'reminders.whatsapp',
  remindersSms: 'reminders.sms',
  remindersVoice: 'reminders.voice',
  payments: 'payments',
  multipleStaff: 'staff.multiple',
  customBranding: 'branding.custom',
} as const;

export type FeatureKey = (typeof FeatureKeys)[keyof typeof FeatureKeys];

export const ALL_FEATURE_KEYS = Object.values(FeatureKeys) as [FeatureKey, ...FeatureKey[]];

export const featureKey = z.enum(ALL_FEATURE_KEYS);

/** Features the booking app needs to know about (sent with GET /public/b/:slug). */
export const CUSTOMER_FACING_FEATURES: readonly FeatureKey[] = [
  FeatureKeys.remindersWhatsapp,
  FeatureKeys.remindersSms,
  FeatureKeys.remindersVoice,
  FeatureKeys.payments,
  FeatureKeys.customBranding,
];

export function isFeatureKey(value: string): value is FeatureKey {
  return (ALL_FEATURE_KEYS as readonly string[]).includes(value);
}

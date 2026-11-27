import { z } from 'zod';
import { FeatureKeys, type FeatureKey } from './features';

/** Ways a customer can be reminded the day before. */
export const REMINDER_CHANNELS = ['whatsapp', 'sms', 'voice'] as const;

export type ReminderChannel = (typeof REMINDER_CHANNELS)[number];

export const reminderChannel = z.enum(REMINDER_CHANNELS);

/** The feature flag that has to be on for a business before customers can choose a channel. */
export const REMINDER_CHANNEL_FEATURES: Record<ReminderChannel, FeatureKey> = {
  whatsapp: FeatureKeys.remindersWhatsapp,
  sms: FeatureKeys.remindersSms,
  voice: FeatureKeys.remindersVoice,
};

/** The channels a business offers, given its enabled features. */
export function enabledReminderChannels(features: readonly string[]): ReminderChannel[] {
  return REMINDER_CHANNELS.filter((channel) =>
    features.includes(REMINDER_CHANNEL_FEATURES[channel]),
  );
}

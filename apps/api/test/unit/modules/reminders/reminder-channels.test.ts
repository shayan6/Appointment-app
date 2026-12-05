import { describe, expect, it } from 'vitest';
import { FeatureKeys, type FeatureKey } from '@appt/shared';
import {
  effectiveFeatures,
  platformReminderChannels,
} from '../../../../src/modules/reminders/reminder-channels.js';

const allReminders = new Set<FeatureKey>([
  FeatureKeys.remindersWhatsapp,
  FeatureKeys.remindersSms,
  FeatureKeys.remindersVoice,
  FeatureKeys.payments,
]);

describe('platformReminderChannels', () => {
  it('lists the channels whose feature flag is on, in a fixed order', () => {
    expect(platformReminderChannels(allReminders)).toEqual(['whatsapp', 'sms', 'voice']);
    expect(platformReminderChannels(new Set([FeatureKeys.remindersSms]))).toEqual(['sms']);
  });
});

describe('effectiveFeatures', () => {
  it('turns off the reminder channels the owner switched off', () => {
    const effective = effectiveFeatures(allReminders, { reminderChannels: ['whatsapp'] });
    expect([...effective].sort()).toEqual(['payments', 'reminders.whatsapp']);
  });

  it('never turns on a channel the platform has off', () => {
    const effective = effectiveFeatures(new Set([FeatureKeys.remindersSms]), {
      reminderChannels: ['whatsapp', 'sms', 'voice'],
    });
    expect([...effective]).toEqual(['reminders.sms']);
  });

  it('leaves the original set alone', () => {
    const enabled = new Set(allReminders);
    effectiveFeatures(enabled, { reminderChannels: [] });
    expect(enabled.size).toBe(4);
  });
});

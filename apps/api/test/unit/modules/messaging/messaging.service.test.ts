import { describe, expect, it } from 'vitest';
import { FeatureKeys, type FeatureKey } from '@appt/shared';
import { chooseMessageChannel } from '../../../../src/modules/messaging/messaging.service.js';

const allOn = new Set<FeatureKey>([FeatureKeys.remindersWhatsapp, FeatureKeys.remindersSms]);

describe('chooseMessageChannel', () => {
  it('prefers WhatsApp when the customer chose it', () => {
    expect(chooseMessageChannel(['sms', 'whatsapp'], allOn)).toBe('whatsapp');
  });

  it('uses SMS when that is all the customer chose', () => {
    expect(chooseMessageChannel(['sms', 'voice'], allOn)).toBe('sms');
  });

  it('falls back to SMS when the business has WhatsApp switched off', () => {
    const smsOnly = new Set<FeatureKey>([FeatureKeys.remindersSms]);
    expect(chooseMessageChannel(['whatsapp', 'sms'], smsOnly)).toBe('sms');
  });

  it('sends nothing without a text channel the customer chose and the business offers', () => {
    expect(chooseMessageChannel([], allOn)).toBeNull();
    expect(chooseMessageChannel(['voice'], allOn)).toBeNull();
    expect(chooseMessageChannel(['whatsapp'], new Set())).toBeNull();
  });
});

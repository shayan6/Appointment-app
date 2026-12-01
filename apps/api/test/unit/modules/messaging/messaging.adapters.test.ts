import { describe, expect, it } from 'vitest';
import {
  createFakeAdapter,
  hideManageTokens,
  maskPhone,
} from '../../../../src/modules/messaging/messaging.adapters.js';

describe('maskPhone', () => {
  it('keeps the start and the last digits only', () => {
    expect(maskPhone('+923001234567')).toBe('+92300****567');
  });
});

describe('hideManageTokens', () => {
  it('removes the secret from manage links', () => {
    expect(hideManageTokens('Change it: https://book.pk/m/K7P-4QX?t=abc_DEF-123 thanks')).toBe(
      'Change it: https://book.pk/m/K7P-4QX?t=… thanks',
    );
  });
});

describe('fake adapter', () => {
  it('logs the message without the phone number or the link secret', async () => {
    const logged: unknown[] = [];
    const adapter = createFakeAdapter('sms', { info: (data: unknown) => logged.push(data) });

    const result = await adapter.send({
      to: '+923001234567',
      kind: 'booking_confirmed',
      language: 'en',
      body: 'Booked. https://book.pk/m/K7P-4QX?t=secret',
      params: [],
    });

    expect(result.providerMessageId).toMatch(/^fake-/);
    const text = JSON.stringify(logged);
    expect(text).not.toContain('secret');
    expect(text).not.toContain('+923001234567');
  });
});

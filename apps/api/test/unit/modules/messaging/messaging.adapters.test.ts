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

  it('hides a number too short to mask safely completely', () => {
    expect(maskPhone('+92300')).toBe('****');
  });
});

describe('hideManageTokens', () => {
  it('removes the secret from manage links', () => {
    expect(hideManageTokens('Change it: https://book.pk/m/K7P-4QX?t=abc_DEF-123 thanks')).toBe(
      'Change it: https://book.pk/m/K7P-4QX?t=… thanks',
    );
  });

  it('hides every secret, also after other query parameters', () => {
    expect(hideManageTokens('a https://x.pk/m/A?lang=ur&t=one b https://x.pk/m/B?t=two')).toBe(
      'a https://x.pk/m/A?lang=ur&t=… b https://x.pk/m/B?t=…',
    );
  });

  it('leaves text without a link alone', () => {
    expect(hideManageTokens('Your booking K7P-4QX is cancelled.')).toBe(
      'Your booking K7P-4QX is cancelled.',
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

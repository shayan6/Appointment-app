import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OutgoingMessage } from '../../../../src/modules/messaging/messaging.adapters.js';
import { createWhatsAppAdapter } from '../../../../src/modules/messaging/whatsapp.adapter.js';

const adapter = createWhatsAppAdapter({
  phoneNumberId: '1234567890',
  accessToken: 'test-token',
  apiVersion: 'v23.0',
});

const message: OutgoingMessage = {
  to: '+923001234567',
  kind: 'booking_confirmed',
  language: 'ur',
  body: 'unused for WhatsApp',
  params: ['Glow Salon', 'Haircut', 'Thu, 3 Dec', '10:30 am', 'K7P-4QX', 'https://book.pk/m/x'],
};

function respondWith(status: number, body: unknown) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('WhatsApp adapter', () => {
  it('sends the approved template in the customer’s language with the params in order', async () => {
    const fetchMock = respondWith(200, { messages: [{ id: 'wamid.ABC' }] });

    await expect(adapter.send(message)).resolves.toEqual({ providerMessageId: 'wamid.ABC' });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://graph.facebook.com/v23.0/1234567890/messages');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer test-token' });
    expect(JSON.parse(String(init.body))).toEqual({
      messaging_product: 'whatsapp',
      to: '923001234567',
      type: 'template',
      template: {
        name: 'booking_confirmed',
        language: { code: 'ur' },
        components: [
          {
            type: 'body',
            parameters: message.params.map((text) => ({ type: 'text', text })),
          },
        ],
      },
    });
  });

  it('fails with Meta’s reason when the message is refused', async () => {
    respondWith(400, { error: { message: 'Template name does not exist' } });
    await expect(adapter.send(message)).rejects.toThrow(/400.*Template name does not exist/);
  });

  it('fails when Meta’s answer has no message id', async () => {
    respondWith(200, { messages: [] });
    await expect(adapter.send(message)).rejects.toThrow(/no id/);
  });
});

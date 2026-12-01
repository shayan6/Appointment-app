import { z } from 'zod';
import type { MessageAdapter } from './messaging.adapters.js';

export type WhatsAppConfig = {
  phoneNumberId: string;
  accessToken: string;
  /** Graph API version, e.g. "v23.0". */
  apiVersion: string;
};

/** A provider that doesn't answer within this time counts as failed, and is retried. */
const TIMEOUT_MS = 10_000;

/**
 * WhatsApp Cloud API (Meta). Messages the business starts must use a template
 * that Meta has approved, so this sends the template named after the message
 * kind (booking_confirmed, ...), in the customer's language, with the params.
 */
export function createWhatsAppAdapter(config: WhatsAppConfig): MessageAdapter {
  const url = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/messages`;

  return {
    async send(message) {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          // Meta wants the number without the +.
          to: message.to.replace(/^\+/, ''),
          type: 'template',
          template: {
            name: message.kind,
            language: { code: message.language },
            components: [
              {
                type: 'body',
                parameters: message.params.map((text) => ({ type: 'text', text })),
              },
            ],
          },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const reason = errorResponse.safeParse(result).data?.error.message ?? 'no details';
        throw new Error(`WhatsApp refused the message (${response.status}): ${reason}`);
      }
      const accepted = sendResponse.safeParse(result);
      if (!accepted.success) throw new Error('WhatsApp accepted the message but returned no id');
      return { providerMessageId: accepted.data.messages[0].id };
    },
  };
}

/** What Meta answers when it accepts a message. */
const sendResponse = z.object({
  messages: z.tuple([z.object({ id: z.string() })]).rest(z.unknown()),
});

/** What Meta answers when it refuses one. */
const errorResponse = z.object({ error: z.object({ message: z.string() }) });

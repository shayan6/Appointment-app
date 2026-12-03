import { randomUUID } from 'node:crypto';
import type { FastifyBaseLogger } from 'fastify';
import type { CustomerLanguage } from '@appt/shared';
import type { MessageChannel } from '../../db/tables.js';
import type { MessageTemplate } from './message-texts.js';

export type OutgoingMessage = {
  /** +923001234567 */
  to: string;
  /** Also the name of the WhatsApp template. */
  kind: MessageTemplate;
  language: CustomerLanguage;
  /** The full text, for SMS. */
  body: string;
  /** The values for the WhatsApp template, in order. */
  params: string[];
};

/**
 * Sends a message through one provider. Every channel's adapter has this shape,
 * so the rest of the API doesn't know or care which provider is behind it.
 * Throws when the provider refuses or can't be reached; the caller retries.
 */
export type MessageAdapter = {
  send: (message: OutgoingMessage) => Promise<{ providerMessageId: string }>;
};

export type MessageAdapters = Record<MessageChannel, MessageAdapter>;

/**
 * Logs messages instead of sending them: for development, tests and the demo
 * server, and for any channel whose provider isn't set up yet.
 */
export function createFakeAdapter(
  channel: MessageChannel,
  log: Pick<FastifyBaseLogger, 'info'>,
): MessageAdapter {
  return {
    async send(message) {
      log.info(
        {
          channel,
          kind: message.kind,
          to: maskPhone(message.to),
          text: hideManageTokens(message.body),
        },
        'message (not sent: fake adapter)',
      );
      return { providerMessageId: `fake-${randomUUID()}` };
    },
  };
}

/** "+923001234567" → "+92300****567": enough to recognise, not enough to misuse. */
export function maskPhone(phone: string): string {
  return phone.length > 9 ? `${phone.slice(0, 6)}****${phone.slice(-3)}` : '****';
}

/** Manage links carry a secret (?t=...), which must never reach the logs. */
export function hideManageTokens(text: string): string {
  return text.replace(/([?&]t=)[^\s&]+/g, '$1…');
}

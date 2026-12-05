import type { FastifyBaseLogger } from 'fastify';
import { REMINDER_CHANNEL_FEATURES, type FeatureKey } from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { MessageChannel, MessageRow, ReminderChannel } from '../../db/tables.js';
import { addMinutes } from '../../utils/time.js';
import type { FeatureService } from '../features/features.service.js';
import { effectiveFeatures } from '../reminders/reminder-channels.js';
import { renderMessage } from './message-texts.js';
import type { MessageAdapters } from './messaging.adapters.js';
import { retryDelayMinutes } from './retry-policy.js';
import {
  claimDueMessage,
  findBookingForMessage,
  insertMessage,
  updateMessage,
} from './messaging.repository.js';

export type MessagingOptions = {
  db: Knex;
  features: FeatureService;
  adapters: MessageAdapters;
  /** Where the booking app runs, for manage links: https://book.example.com */
  bookingAppUrl: string;
  log: Pick<FastifyBaseLogger, 'info' | 'warn' | 'error'>;
};

export type MessagingService = ReturnType<typeof createMessagingService>;

/**
 * Messages to customers about their bookings. Queuing writes the message to the
 * outbox after the booking change is saved; `sendDueMessages` (a background
 * task) sends it. Neither ever undoes or fails a booking: a problem is logged,
 * and a failed send is retried.
 */
export function createMessagingService(options: MessagingOptions) {
  const { db, log } = options;

  /** Right after a booking: the reference and the link to change or cancel it. */
  async function queueConfirmation(input: {
    businessId: string;
    appointmentId: string;
    manageToken: string;
  }): Promise<void> {
    await queue('booking_confirmed', input.businessId, input.appointmentId, input.manageToken);
  }

  /** After a booking was cancelled or moved, by the owner or by the customer. */
  async function queueChangeNotice(input: {
    businessId: string;
    appointmentId: string;
    kind: 'booking_cancelled' | 'booking_moved';
  }): Promise<void> {
    await queue(input.kind, input.businessId, input.appointmentId);
  }

  async function queue(
    kind: MessageRow['kind'],
    businessId: string,
    appointmentId: string,
    manageToken?: string,
  ): Promise<void> {
    try {
      const booking = await findBookingForMessage(db, businessId, appointmentId);
      if (!booking) throw new Error('Booking not found for message');

      const enabled = effectiveFeatures(await options.features.getEnabledFeatures(businessId), {
        reminderChannels: booking.businessReminderChannels,
      });
      const channel = chooseMessageChannel(booking.reminderChannels, enabled);
      if (!channel) return;

      const { body, params } = renderMessage(kind, booking.language, {
        businessName: booking.businessName,
        serviceName: booking.serviceName,
        startsAt: booking.startsAt,
        timezone: booking.timezone,
        refCode: booking.refCode,
        manageLink: manageToken ? buildManageLink(booking.refCode, manageToken) : undefined,
      });
      await insertMessage(db, {
        businessId,
        appointmentId,
        kind,
        channel,
        toPhone: booking.phone,
        language: booking.language,
        body,
        params,
      });
    } catch (err) {
      // The booking change is already saved; the customer sees it on screen or in the dashboard.
      log.error({ err, kind, appointmentId }, 'could not queue message');
    }
  }

  function buildManageLink(refCode: string, token: string): string {
    const base = options.bookingAppUrl.replace(/\/+$/, '');
    return `${base}/m/${encodeURIComponent(refCode)}?t=${encodeURIComponent(token)}`;
  }

  /**
   * Sends messages that are due, one at a time, each in its own short
   * transaction. Returns how many were handled (sent or failed).
   */
  async function sendDueMessages(now = new Date(), limit = 20): Promise<number> {
    let handled = 0;
    while (handled < limit && (await sendNextDueMessage(now))) handled++;
    return handled;
  }

  async function sendNextDueMessage(now: Date): Promise<boolean> {
    return db.transaction(async (trx) => {
      const message = await claimDueMessage(trx, now);
      if (!message) return false;

      const attempts = message.attempts + 1;
      try {
        const { providerMessageId } = await options.adapters[message.channel].send({
          to: message.toPhone,
          kind: message.kind,
          language: message.language,
          body: message.body,
          params: message.params,
        });
        await updateMessage(trx, message.id, {
          status: 'sent',
          attempts,
          providerMessageId,
          sentAt: now,
          lastError: null,
        });
      } catch (err) {
        const error = err instanceof Error ? err.message : String(err);
        const retryInMinutes = retryDelayMinutes(attempts);
        const isFinal = retryInMinutes === null;
        log.warn(
          { messageId: message.id, channel: message.channel, attempts, error, isFinal },
          'message could not be sent',
        );
        await updateMessage(trx, message.id, {
          status: isFinal ? 'failed' : 'pending',
          attempts,
          lastError: error.slice(0, 500),
          ...(isFinal ? {} : { nextAttemptAt: addMinutes(now, retryInMinutes) }),
        });
      }
      return true;
    });
  }

  return { queueConfirmation, queueChangeNotice, sendDueMessages };
}

/**
 * The one channel a booking's messages go out on: WhatsApp if the customer chose
 * it, otherwise SMS, and only while the business offers that channel (pass the
 * effective features: the platform's flags with the owner's switches).
 * One message, not one per channel, so nobody gets the same text twice.
 * Customers who chose no text channel (none, or only a voice call) get none.
 */
export function chooseMessageChannel(
  reminderChannels: readonly ReminderChannel[],
  enabledFeatures: ReadonlySet<FeatureKey>,
): MessageChannel | null {
  const preference: MessageChannel[] = ['whatsapp', 'sms'];
  return (
    preference.find(
      (channel) =>
        reminderChannels.includes(channel) &&
        enabledFeatures.has(REMINDER_CHANNEL_FEATURES[channel]),
    ) ?? null
  );
}

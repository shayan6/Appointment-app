import type { FastifyBaseLogger } from 'fastify';
import { REMINDER_CHANNEL_FEATURES } from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { MessageChannel, ReminderChannel } from '../../db/tables.js';
import { addMinutes } from '../../utils/time.js';
import { findBusinessById } from '../businesses/businesses.repository.js';
import type { FeatureService } from '../features/features.service.js';
import { renderMessage } from '../messaging/message-texts.js';
import type { MessageAdapters } from '../messaging/messaging.adapters.js';
import {
  findBookingForMessage,
  type BookingForMessage,
} from '../messaging/messaging.repository.js';
import { retryDelayMinutes } from '../messaging/retry-policy.js';
import { effectiveFeatures } from './reminder-channels.js';
import { reminderSendAt, withinSendingHours } from './reminder-times.js';
import {
  claimDueReminder,
  replaceReminders,
  updateReminder,
  type DueReminder,
} from './reminders.repository.js';

/** Channels with reminders so far. Voice-call reminders come in phase B6. */
const TEXT_CHANNELS: MessageChannel[] = ['whatsapp', 'sms'];

/**
 * Sets an appointment's reminders for its current time: one per text channel the
 * customer chose, at the business's send time. Replaces any it had, so a moved
 * appointment is reminded about its new time. Call it in the transaction that
 * confirms or moves the appointment.
 *
 * Returns when the reminder goes out, or null when there's none (no channel
 * chosen, or too late for one).
 */
export async function scheduleReminders(
  trx: Knex.Transaction,
  input: {
    businessId: string;
    appointmentId: string;
    startsAt: Date;
    reminderChannels: readonly ReminderChannel[];
    now: Date;
  },
): Promise<Date | null> {
  const business = await findBusinessById(trx, input.businessId);
  if (!business) throw new Error('Business not found');

  const sendAt =
    input.reminderChannels.length === 0
      ? null
      : reminderSendAt({
          startsAt: input.startsAt,
          sendTime: business.reminderSendTime,
          timezone: business.timezone,
          now: input.now,
        });
  const channels = TEXT_CHANNELS.filter((channel) => input.reminderChannels.includes(channel));

  await replaceReminders(
    trx,
    input,
    sendAt ? channels.map((channel) => ({ channel, sendAt })) : [],
  );
  return sendAt;
}

export type ReminderServiceOptions = {
  db: Knex;
  features: FeatureService;
  adapters: MessageAdapters;
  log: Pick<FastifyBaseLogger, 'info' | 'warn' | 'error'>;
};

export type ReminderService = ReturnType<typeof createReminderService>;

/** Sends the day-before reminders when they're due (a background task calls it). */
export function createReminderService(options: ReminderServiceOptions) {
  const { db, log } = options;

  /**
   * Handles reminders that are due, one at a time, each in its own short
   * transaction. Returns how many were handled (sent, retried, moved or skipped).
   */
  async function sendDueReminders(now = new Date(), limit = 20): Promise<number> {
    let handled = 0;
    while (handled < limit && (await handleNextDueReminder(now))) handled++;
    return handled;
  }

  async function handleNextDueReminder(now: Date): Promise<boolean> {
    return db.transaction(async (trx) => {
      const reminder = await claimDueReminder(trx, now);
      if (!reminder) return false;
      await handleReminder(trx, reminder, now);
      return true;
    });
  }

  async function handleReminder(trx: Knex.Transaction, reminder: DueReminder, now: Date) {
    const channel = reminder.channel;
    if (channel === 'voice') {
      await updateReminder(trx, reminder.id, skipped('Voice-call reminders are not available yet'));
      return;
    }
    const booking = await findBookingForMessage(trx, reminder.businessId, reminder.appointmentId);
    if (!booking) {
      await updateReminder(trx, reminder.id, { status: 'failed', lastError: 'Booking not found' });
      return;
    }
    const stop = await reasonNotToSend(reminder, channel, booking, now);
    if (stop) {
      await updateReminder(trx, reminder.id, stop);
      return;
    }
    // Due at night (e.g. after the server was down): wait for the morning instead.
    const sendableAt = withinSendingHours(now, booking.timezone);
    if (sendableAt > now) {
      await updateReminder(trx, reminder.id, { sendAt: sendableAt });
      return;
    }
    await send(trx, reminder, channel, booking, now);
  }

  /** Why this reminder shouldn't go out at all, as the change to record; null to send it. */
  async function reasonNotToSend(
    reminder: DueReminder,
    channel: MessageChannel,
    booking: BookingForMessage,
    now: Date,
  ) {
    if (reminder.appointmentStatus !== 'confirmed') return { status: 'cancelled' as const };
    if (now >= reminder.startsAt) return skipped('The appointment had already started');
    const enabled = effectiveFeatures(
      await options.features.getEnabledFeatures(reminder.businessId),
      { reminderChannels: booking.businessReminderChannels },
    );
    if (!enabled.has(REMINDER_CHANNEL_FEATURES[channel])) {
      return skipped('The business has switched this channel off');
    }
    return null;
  }

  async function send(
    trx: Knex.Transaction,
    reminder: DueReminder,
    channel: MessageChannel,
    booking: BookingForMessage,
    now: Date,
  ) {
    const { body, params } = renderMessage('booking_reminder', booking.language, {
      businessName: booking.businessName,
      serviceName: booking.serviceName,
      startsAt: booking.startsAt,
      timezone: booking.timezone,
      refCode: booking.refCode,
    });
    const attempts = reminder.attempts + 1;
    try {
      const { providerMessageId } = await options.adapters[channel].send({
        to: booking.phone,
        kind: 'booking_reminder',
        language: booking.language,
        body,
        params,
      });
      await updateReminder(trx, reminder.id, {
        status: 'sent',
        attempts,
        providerMessageId,
        sentAt: now,
        lastError: null,
      });
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      const delay = retryDelayMinutes(attempts);
      // A retry also keeps to sending hours, and is pointless once the appointment starts.
      const retryAt =
        delay === null ? null : withinSendingHours(addMinutes(now, delay), booking.timezone);
      const isFinal = retryAt === null || retryAt >= reminder.startsAt;
      log.warn(
        { reminderId: reminder.id, channel, attempts, error, isFinal },
        'reminder could not be sent',
      );
      await updateReminder(trx, reminder.id, {
        status: isFinal ? 'failed' : 'scheduled',
        attempts,
        lastError: error.slice(0, 500),
        ...(isFinal ? {} : { sendAt: retryAt }),
      });
    }
  }

  return { sendDueReminders };
}

function skipped(reason: string) {
  return { status: 'skipped' as const, lastError: reason };
}

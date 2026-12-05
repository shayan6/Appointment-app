import {
  ErrorCodes,
  type ReminderPreview,
  type ReminderPreviewQuery,
  type ReminderSettings,
  type UpdateReminderSettingsRequest,
} from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { BusinessRow } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import { addDays, localDateOf, localTimeToUtc } from '../../utils/time.js';
import type { FeatureService } from '../features/features.service.js';
import { renderMessage } from '../messaging/message-texts.js';
import { findActiveServices } from '../services/services.repository.js';
import { platformReminderChannels } from './reminder-channels.js';
import { reminderSendAt, withinSendingHours } from './reminder-times.js';
import { findWaitingReminders, updateReminder } from './reminders.repository.js';

/** The reminder settings page: each channel the platform allows, with the owner's choices. */
export async function getReminderSettings(
  features: FeatureService,
  business: BusinessRow,
): Promise<ReminderSettings> {
  const allowed = platformReminderChannels(await features.getEnabledFeatures(business.id));
  return {
    channels: allowed.map((channel) => ({
      channel,
      isOn: business.reminderChannels.includes(channel),
    })),
    sendTime: business.reminderSendTime,
    messageLanguage: business.messageLanguage,
  };
}

/**
 * Saves the owner's choices. A channel the platform has switched off can't be
 * switched on (403 FEATURE_DISABLED). A new send time moves the reminders that
 * are still waiting, so it applies to bookings already made too.
 */
export async function updateReminderSettings(
  db: Knex,
  features: FeatureService,
  business: BusinessRow,
  input: UpdateReminderSettingsRequest,
  now = new Date(),
): Promise<ReminderSettings> {
  const allowed = platformReminderChannels(await features.getEnabledFeatures(business.id));
  if (input.channels.some((channel) => !allowed.includes(channel))) {
    throw new AppError(
      403,
      ErrorCodes.FEATURE_DISABLED,
      'This reminder channel is not available for this business',
    );
  }

  const updated = await db.transaction(async (trx) => {
    const [row] = await trx('businesses')
      .where({ id: business.id })
      .update({
        reminderChannels: input.channels,
        reminderSendTime: input.sendTime,
        messageLanguage: input.messageLanguage,
        updatedAt: trx.fn.now() as unknown as Date,
      })
      .returning('*');
    if (!row) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');
    if (row.reminderSendTime !== business.reminderSendTime) {
      await moveWaitingReminders(trx, row, now);
    }
    return row;
  });
  return getReminderSettings(features, updated);
}

/**
 * Re-times the reminders that haven't been tried yet for the business's new send
 * time. One whose new time has already passed goes out at the next sending
 * moment instead, if that's still before the appointment: changing the setting
 * never quietly drops a reminder a customer was promised.
 */
async function moveWaitingReminders(trx: Knex.Transaction, business: BusinessRow, now: Date) {
  for (const reminder of await findWaitingReminders(trx, business.id)) {
    const planned = reminderSendAt({
      startsAt: reminder.startsAt,
      sendTime: business.reminderSendTime,
      timezone: business.timezone,
      now,
    });
    const soonest = withinSendingHours(now, business.timezone);
    const sendAt = planned ?? (soonest < reminder.startsAt ? soonest : null);
    await updateReminder(
      trx,
      reminder.id,
      sendAt ? { sendAt } : { status: 'skipped', lastError: 'Too late for the new reminder time' },
    );
  }
}

/** The booking reference shown in previews. */
const PREVIEW_REF = 'K7P-4QX';

/**
 * The reminder as a customer gets it, filled in with an example booking (the
 * first service, tomorrow at 10:00). Any
 * channel the platform allows can be previewed, so the owner can see it before
 * switching it on. Voice calls read out the same text (phase B6).
 */
export async function previewReminder(
  db: Knex,
  features: FeatureService,
  business: BusinessRow,
  query: ReminderPreviewQuery,
  now = new Date(),
): Promise<ReminderPreview> {
  const allowed = platformReminderChannels(await features.getEnabledFeatures(business.id));
  if (!allowed.includes(query.channel)) {
    throw new AppError(
      403,
      ErrorCodes.FEATURE_DISABLED,
      'This reminder channel is not available for this business',
    );
  }

  const language = query.language ?? business.messageLanguage;
  const [service] = await findActiveServices(db, business.id);
  const tomorrow = addDays(localDateOf(now, business.timezone), 1);
  const { body } = renderMessage('booking_reminder', language, {
    businessName: business.name,
    serviceName: service?.name ?? 'Consultation',
    startsAt: localTimeToUtc(tomorrow, 10 * 60, business.timezone),
    timezone: business.timezone,
    refCode: PREVIEW_REF,
  });
  return { channel: query.channel, language, text: body };
}

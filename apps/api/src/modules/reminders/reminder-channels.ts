import {
  ErrorCodes,
  REMINDER_CHANNELS,
  REMINDER_CHANNEL_FEATURES,
  type FeatureKey,
  type ReminderChannel,
} from '@appt/shared';
import type { BusinessRow } from '../../db/tables.js';
import { AppError } from '../../utils/errors.js';
import type { FeatureService } from '../features/features.service.js';

/**
 * Who decides which reminder channels customers get:
 * - the platform, per client, with feature flags (reminders.whatsapp, ...);
 * - the owner, within those, on the dashboard's reminder settings.
 * A channel is offered only when both have it on. This file is the one place
 * that combines them; everything else asks it.
 */

/** The channels the platform allows the business, whatever the owner chose. */
export function platformReminderChannels(enabled: ReadonlySet<FeatureKey>): ReminderChannel[] {
  return REMINDER_CHANNELS.filter((channel) => enabled.has(REMINDER_CHANNEL_FEATURES[channel]));
}

/**
 * The business's features as customers and the dashboard see them: a reminder
 * channel the owner has switched off counts as off.
 */
export function effectiveFeatures(
  enabled: ReadonlySet<FeatureKey>,
  business: Pick<BusinessRow, 'reminderChannels'>,
): Set<FeatureKey> {
  const effective = new Set(enabled);
  for (const channel of REMINDER_CHANNELS) {
    if (!business.reminderChannels.includes(channel)) {
      effective.delete(REMINDER_CHANNEL_FEATURES[channel]);
    }
  }
  return effective;
}

/** effectiveFeatures for a business, read fresh (one query, like every feature check). */
export async function getEffectiveFeatures(
  features: FeatureService,
  business: Pick<BusinessRow, 'id' | 'reminderChannels'>,
): Promise<Set<FeatureKey>> {
  return effectiveFeatures(await features.getEnabledFeatures(business.id), business);
}

/** Throws 403 FEATURE_DISABLED unless every channel is offered to customers. */
export async function assertChannelsOffered(
  features: FeatureService,
  business: Pick<BusinessRow, 'id' | 'reminderChannels'>,
  channels: readonly ReminderChannel[],
): Promise<void> {
  if (channels.length === 0) return;
  const effective = await getEffectiveFeatures(features, business);
  if (channels.some((channel) => !effective.has(REMINDER_CHANNEL_FEATURES[channel]))) {
    throw new AppError(
      403,
      ErrorCodes.FEATURE_DISABLED,
      'This reminder channel is not available for this business',
    );
  }
}

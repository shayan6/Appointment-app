import {
  CUSTOMER_FACING_FEATURES,
  type BookingPageResponse,
  type ConfirmResponse,
  type CustomerLanguage,
  type HoldResponse,
  type ReminderChannel,
  type SlotsResponse,
} from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { BusinessRow } from '../../db/tables.js';
import type { FeatureService } from '../features/features.service.js';
import type { MessagingService } from '../messaging/messaging.service.js';
import { assertChannelsOffered, getEffectiveFeatures } from '../reminders/reminder-channels.js';
import { localDateOf } from '../../utils/time.js';
import { HOLD_MINUTES, confirmHold, createHold } from '../bookings/bookings.service.js';
import { findActiveServices } from '../services/services.repository.js';
import { getSlots } from '../slots/slots.service.js';

/** Everything the booking app needs for a business's first step. */
export async function getBookingPage(
  db: Knex,
  features: FeatureService,
  business: BusinessRow,
): Promise<BookingPageResponse> {
  const services = await findActiveServices(db, business.id);
  const enabled = await getEffectiveFeatures(features, business);

  return {
    business: {
      slug: business.slug,
      name: business.name,
      logoUrl: business.logoUrl,
      address: business.address,
      phone: business.phone,
      timezone: business.timezone,
    },
    services: services.map((service) => ({
      id: service.id,
      name: service.name,
      description: service.description,
      durationMinutes: service.durationMinutes,
      price: { amountMinor: service.priceMinor, currency: service.currency },
    })),
    features: CUSTOMER_FACING_FEATURES.filter((key) => enabled.has(key)),
  };
}

/**
 * Bookable times for a service, day by day. Taken times are included with
 * isAvailable: false, so the booking app can show them crossed out.
 */
export async function getPublicSlots(
  db: Knex,
  business: BusinessRow,
  query: { serviceId: string; from?: string; days: number },
): Promise<SlotsResponse> {
  const { days } = await getSlots(db, {
    businessId: business.id,
    serviceId: query.serviceId,
    fromDate: query.from ?? localDateOf(new Date(), business.timezone),
    days: query.days,
  });

  return {
    timezone: business.timezone,
    days: days.map((day) => ({
      date: day.date,
      isClosed: day.isClosed,
      slots: day.slots.map((slot) => ({
        startsAt: slot.startsAt.toISOString(),
        endsAt: slot.endsAt.toISOString(),
        isAvailable: slot.isAvailable,
      })),
    })),
  };
}

/** Reserves a time for HOLD_MINUTES while the customer enters their details. */
export async function holdTime(
  db: Knex,
  business: BusinessRow,
  input: { serviceId: string; startsAt: string },
): Promise<HoldResponse> {
  const hold = await createHold(db, {
    businessId: business.id,
    serviceId: input.serviceId,
    startsAt: new Date(input.startsAt),
  });
  return {
    holdId: hold.holdId,
    startsAt: hold.startsAt.toISOString(),
    endsAt: hold.endsAt.toISOString(),
    expiresAt: hold.expiresAt.toISOString(),
    expiresInSeconds: HOLD_MINUTES * 60,
  };
}

/**
 * Confirms a hold. Each reminder channel must be offered by the business (the
 * platform's flag and the owner's switch); otherwise 403 FEATURE_DISABLED,
 * whatever the booking app showed.
 * Then queues the confirmation message with the manage link.
 */
export async function confirmBooking(
  db: Knex,
  features: FeatureService,
  messaging: MessagingService,
  business: BusinessRow,
  input: {
    holdId: string;
    name: string;
    phone: string;
    reminderChannels: ReminderChannel[];
    language: CustomerLanguage;
    notes?: string | null;
  },
): Promise<ConfirmResponse> {
  await assertChannelsOffered(features, business, input.reminderChannels);

  const booking = await confirmHold(db, {
    businessId: business.id,
    holdId: input.holdId,
    customer: { name: input.name, phone: input.phone },
    reminderChannels: input.reminderChannels,
    language: input.language,
    notes: input.notes,
  });
  await messaging.queueConfirmation({
    businessId: business.id,
    appointmentId: booking.appointmentId,
    manageToken: booking.manageToken,
  });

  return {
    refCode: booking.refCode,
    manageToken: booking.manageToken,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    phone: booking.phone,
    reminderChannels: input.reminderChannels,
    reminderSendAt: booking.reminderSendAt?.toISOString() ?? null,
  };
}

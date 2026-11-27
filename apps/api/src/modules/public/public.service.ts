import {
  CUSTOMER_FACING_FEATURES,
  type BookingPageResponse,
  type SlotsResponse,
} from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { BusinessRow } from '../../db/tables.js';
import type { FeatureService } from '../features/features.service.js';
import { localDateOf } from '../../utils/time.js';
import { findActiveServices } from '../services/services.repository.js';
import { getSlots } from '../slots/slots.service.js';

/** Everything the booking app needs for a business's first step. */
export async function getBookingPage(
  db: Knex,
  features: FeatureService,
  business: BusinessRow,
): Promise<BookingPageResponse> {
  const services = await findActiveServices(db, business.id);
  const enabled = await features.getEnabledFeatures(business.id);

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

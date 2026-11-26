import { CUSTOMER_FACING_FEATURES, type BookingPageResponse } from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import type { BusinessRow } from '../../db/tables.js';
import type { FeatureService } from '../features/features.service.js';
import { findActiveServices } from '../services/services.repository.js';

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

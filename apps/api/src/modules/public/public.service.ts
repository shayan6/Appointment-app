import { ErrorCodes, type BookingPageResponse } from '@appt/shared';
import type { Knex } from '../../db/knex.js';
import { AppError } from '../../lib/errors.js';
import { findBusinessBySlug } from '../businesses/businesses.repository.js';
import { findActiveServices } from '../services/services.repository.js';

/** Everything the booking app needs for a business's first step. */
export async function getBookingPage(db: Knex, slug: string): Promise<BookingPageResponse> {
  const business = await findBusinessBySlug(db, slug);
  if (!business) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');
  }

  const services = await findActiveServices(db, business.id);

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
  };
}

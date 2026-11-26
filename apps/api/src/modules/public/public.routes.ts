import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { ErrorCodes, businessSlug } from '@appt/shared';
import { AppError } from '../../lib/errors.js';
import { getBookingPage } from './public.service.js';

const bookingPageParams = z.object({ slug: z.string() });

/** Routes used by the customer booking app. No login; the business comes from the link's slug. */
export async function publicRoutes(app: FastifyInstance) {
  app.get('/public/b/:slug', async (request) => {
    const slug = parseSlug(bookingPageParams.parse(request.params).slug);
    return getBookingPage(app.db, slug);
  });
}

/** Accepts "/b/Demo" as "demo". A malformed slug can't match a business, so it's a 404. */
function parseSlug(raw: string): string {
  const result = businessSlug.safeParse(raw.trim().toLowerCase());
  if (!result.success) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');
  }
  return result.data;
}

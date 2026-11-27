import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ErrorCodes, businessSlug, slotsQuery } from '@appt/shared';
import { AppError } from '../../utils/errors.js';
import { findBusinessBySlug } from '../businesses/businesses.repository.js';
import { getBookingPage, getPublicSlots } from './public.service.js';

const slugParams = z.object({ slug: z.string() });

/** Routes used by the customer booking app. No login; the business comes from the link's slug. */
export async function publicRoutes(app: FastifyInstance) {
  app.get('/public/b/:slug', { preHandler: resolveBusinessFromSlug }, async (request) => {
    return getBookingPage(app.db, app.features, requireBusiness(request));
  });

  app.get('/public/b/:slug/slots', { preHandler: resolveBusinessFromSlug }, async (request) => {
    const query = slotsQuery.parse(request.query);
    return getPublicSlots(app.db, requireBusiness(request), query);
  });
}

/** Sets `request.business` from the :slug in the URL, so feature guards and handlers can use it. */
export async function resolveBusinessFromSlug(request: FastifyRequest): Promise<void> {
  const slug = parseSlug(slugParams.parse(request.params).slug);
  const business = await findBusinessBySlug(request.server.db, slug);
  if (!business) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');
  request.business = business;
}

function requireBusiness(request: FastifyRequest) {
  if (!request.business) throw new Error('Route needs resolveBusinessFromSlug');
  return request.business;
}

/** Accepts "/b/Demo" as "demo". A malformed slug can't match a business, so it's a 404. */
function parseSlug(raw: string): string {
  const result = businessSlug.safeParse(raw.trim().toLowerCase());
  if (!result.success) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');
  }
  return result.data;
}

import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import {
  ErrorCodes,
  businessSlug,
  confirmRequest,
  holdRequest,
  normalizePhone,
  slotsQuery,
} from '@appt/shared';
import { AppError } from '../../utils/errors.js';
import { createRateLimiter, type RateLimiter } from '../../utils/rate-limiter.js';
import { releaseHold } from '../bookings/bookings.service.js';
import { findBusinessBySlug } from '../businesses/businesses.repository.js';
import { confirmBooking, getBookingPage, getPublicSlots, holdTime } from './public.service.js';

const slugParams = z.object({ slug: z.string() });
const holdParams = z.object({ holdId: z.string() });

/** Limits that stop one person or script from filling a business's calendar. */
export const PUBLIC_RATE_LIMITS = {
  holdsPerIp: { limit: 30, windowMs: 10 * 60_000 },
  confirmsPerIp: { limit: 10, windowMs: 10 * 60_000 },
  confirmsPerPhone: { limit: 5, windowMs: 60 * 60_000 },
};

/** Routes used by the customer booking app. No login; the business comes from the link's slug. */
export async function publicRoutes(app: FastifyInstance) {
  const holdsPerIp = createRateLimiter(PUBLIC_RATE_LIMITS.holdsPerIp);
  const confirmsPerIp = createRateLimiter(PUBLIC_RATE_LIMITS.confirmsPerIp);
  const confirmsPerPhone = createRateLimiter(PUBLIC_RATE_LIMITS.confirmsPerPhone);

  app.get('/public/b/:slug', { preHandler: resolveBusinessFromSlug }, async (request) => {
    return getBookingPage(app.db, app.features, requireBusiness(request));
  });

  app.get('/public/b/:slug/slots', { preHandler: resolveBusinessFromSlug }, async (request) => {
    const query = slotsQuery.parse(request.query);
    return getPublicSlots(app.db, requireBusiness(request), query);
  });

  app.post(
    '/public/b/:slug/holds',
    { preHandler: resolveBusinessFromSlug },
    async (request, reply) => {
      enforceLimit(holdsPerIp, `ip:${request.ip}`, reply);
      const body = holdRequest.parse(request.body);
      const hold = await holdTime(app.db, requireBusiness(request), body);
      return reply.status(201).send(hold);
    },
  );

  app.delete(
    '/public/b/:slug/holds/:holdId',
    { preHandler: resolveBusinessFromSlug },
    async (request, reply) => {
      const holdId = parseHoldId(request.params);
      await releaseHold(app.db, { businessId: requireBusiness(request).id, holdId });
      return reply.status(204).send();
    },
  );

  app.post(
    '/public/b/:slug/holds/:holdId/confirm',
    { preHandler: resolveBusinessFromSlug },
    async (request, reply) => {
      const business = requireBusiness(request);
      enforceLimit(confirmsPerIp, `ip:${request.ip}`, reply);
      const holdId = parseHoldId(request.params);
      const body = confirmRequest.parse(request.body);
      enforceLimit(confirmsPerPhone, `${business.id}:${normalizePhone(body.phone)}`, reply);

      return confirmBooking(app.db, app.features, business, { holdId, ...body });
    },
  );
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

/** A hold id that isn't a UUID can't exist, so it's a 404 like any unknown hold. */
function parseHoldId(params: unknown): string {
  const result = z.string().uuid().safeParse(holdParams.parse(params).holdId);
  if (!result.success) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Booking not found');
  return result.data;
}

function enforceLimit(limiter: RateLimiter, key: string, reply: FastifyReply): void {
  const { allowed, retryAfterSeconds } = limiter.hit(key);
  if (!allowed) {
    reply.header('retry-after', String(retryAfterSeconds));
    throw new AppError(429, ErrorCodes.RATE_LIMITED, 'Too many attempts. Please try again later.');
  }
}

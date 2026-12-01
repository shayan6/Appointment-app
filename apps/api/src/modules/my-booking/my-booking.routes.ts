import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { manageSlotsQuery, manageTokenQuery, myBookingRescheduleRequest } from '@appt/shared';
import { createRateLimiter, enforceRateLimit } from '../../utils/rate-limiter.js';
import {
  cancelMyBooking,
  getMyBooking,
  getMyBookingSlots,
  rescheduleMyBooking,
  type ManageLink,
} from './my-booking.service.js';

const refParams = z.object({ ref: z.string().max(20) });

/** Generous for a customer (the page reloads free times every 30 s), tight for guessing links. */
export const MY_BOOKING_RATE_LIMIT = { limit: 120, windowMs: 10 * 60_000 };

/**
 * A customer's own booking, from the link they got when booking. No login: the
 * link's secret token is the key. Registered outside the dashboard group.
 */
export async function myBookingRoutes(app: FastifyInstance) {
  const perIp = createRateLimiter(MY_BOOKING_RATE_LIMIT);

  app.addHook('preHandler', async (request, reply) => {
    enforceRateLimit(perIp, `ip:${request.ip}`, reply);
  });

  app.get('/public/bookings/:ref', async (request) =>
    getMyBooking(app.db, app.features, manageLink(request)),
  );

  app.get('/public/bookings/:ref/slots', async (request) => {
    const query = manageSlotsQuery.parse(request.query);
    return getMyBookingSlots(app.db, manageLink(request), query);
  });

  app.post('/public/bookings/:ref/cancel', async (request) =>
    cancelMyBooking(app.db, app.features, app.messaging, manageLink(request)),
  );

  app.post('/public/bookings/:ref/reschedule', async (request) => {
    const { startsAt } = myBookingRescheduleRequest.parse(request.body);
    return rescheduleMyBooking(app.db, app.features, app.messaging, manageLink(request), startsAt);
  });
}

/** The reference from the path and the token from ?token=. A missing token is a 404 like a wrong one. */
function manageLink(request: FastifyRequest): ManageLink {
  const { ref } = refParams.parse(request.params);
  const result = manageTokenQuery.safeParse(request.query);
  return { ref, token: result.success ? result.data.token : '' };
}

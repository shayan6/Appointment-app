import type { FastifyRequest } from 'fastify';
import type { FeatureKey } from '@appt/shared';

/**
 * Route guard: refuses the request with 403 FEATURE_DISABLED unless the
 * request's business has the feature. The API is the authority; hiding a
 * button in the frontend is never enough.
 *
 *   app.addHook('preHandler', requireFeature(FeatureKeys.payments));
 *
 * Needs `request.business`, set by the route's tenant resolution (the booking
 * link's slug for public routes, the login session for dashboard routes).
 */
export function requireFeature(key: FeatureKey) {
  return async function featureGuard(request: FastifyRequest): Promise<void> {
    if (!request.business) {
      throw new Error(`requireFeature('${key}') used on a route that doesn't resolve a business`);
    }
    await request.server.features.assertFeatureEnabled(request.business.id, key);
  };
}

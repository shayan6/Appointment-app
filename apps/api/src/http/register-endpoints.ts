import type { FastifyInstance, FastifyRequest, HTTPMethods } from 'fastify';
import { ErrorCodes } from '@appt/shared';
import { AppError } from '../utils/errors.js';
import { requireAuth } from '../modules/auth/auth.guard.js';
import { requireOwnBusiness } from '../modules/businesses/businesses.guard.js';
import type { Access, EndpointConfig, HandlerContext, Middleware } from './endpoint.js';

/** Sets `request.business` to the logged-in owner's business (403 for an admin without one). */
async function loadOwnBusiness(request: FastifyRequest): Promise<void> {
  request.business = await requireOwnBusiness(request);
}

const ACCESS_GUARDS: Record<Access, Middleware[]> = {
  public: [],
  session: [requireAuth],
  owner: [requireAuth, loadOwnBusiness],
};

/**
 * Turns endpoint configs into Fastify routes. For each request: access →
 * middlewares → validation (params, then query and body) → handler → status.
 * Errors go through the app's error handler, so every failure keeps the
 * `{ error: { code, message } }` shape.
 */
export function registerEndpoints(
  app: FastifyInstance,
  endpoints: readonly EndpointConfig[],
): void {
  for (const endpoint of endpoints) {
    app.route({
      method: endpoint.method.toUpperCase() as HTTPMethods,
      url: endpoint.path,
      preHandler: [...ACCESS_GUARDS[endpoint.access], ...(endpoint.middlewares ?? [])],
      async handler(request, reply) {
        const { validate } = endpoint;
        const params = parseParams(endpoint, request.params);
        const query = validate?.query ? validate.query.parse(request.query) : request.query;
        const body = validate?.body ? validate.body.parse(request.body) : request.body;

        // Set before the handler, so a handler can still choose another (health's 503).
        if (endpoint.status) reply.status(endpoint.status);
        // The access guards above guarantee `auth` and `business` where the type promises them.
        const context = {
          body,
          query,
          params,
          db: app.db,
          features: app.features,
          messaging: app.messaging,
          reminders: app.reminders,
          log: request.log,
          auth: request.auth,
          business: request.business,
          request,
          reply,
        } as HandlerContext<unknown, unknown, unknown, Access>;
        const result = await endpoint.handler(context);
        return reply.send(result);
      },
    });
  }
}

/** A malformed id or slug can't exist, so invalid path params are a 404 like any unknown one. */
function parseParams(endpoint: EndpointConfig, params: unknown): unknown {
  const schema = endpoint.validate?.params;
  if (!schema) return params;
  const result = schema.safeParse(params);
  if (!result.success) throw new AppError(404, ErrorCodes.NOT_FOUND, 'Not found');
  return result.data;
}

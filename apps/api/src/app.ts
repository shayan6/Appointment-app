import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import { ZodError } from 'zod';
import { ErrorCodes, type ApiError } from '@appt/shared';
import type { Knex } from './db/knex.js';
import type { BusinessRow } from './db/tables.js';
import { AppError } from './lib/errors.js';
import { createFeatureService, type FeatureService } from './modules/features/features.service.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { publicRoutes } from './modules/public/public.routes.js';

declare module 'fastify' {
  // Module augmentation has to use `interface` (declaration merging).
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface FastifyInstance {
    db: Knex;
    features: FeatureService;
  }
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface FastifyRequest {
    /** The business (tenant) this request is for, once a route has resolved it. */
    business: BusinessRow | null;
  }
}

export type AppOptions = {
  db: Knex;
  corsOrigins: string[];
  logLevel?: string;
  prettyLogs?: boolean;
};

/** Builds the app without starting it, so tests can call `app.inject()`. */
export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: opts.logLevel ?? 'info',
      ...(opts.prettyLogs ? { transport: { target: 'pino-pretty' } } : {}),
    },
    trustProxy: true,
  });

  app.decorate('db', opts.db);
  app.decorate('features', createFeatureService(opts.db, { log: app.log }));
  app.decorateRequest('business', null);
  await app.register(cors, { origin: opts.corsOrigins, credentials: true });

  // Every error leaves the API in the same shape: { error: { code, message } }.
  app.setErrorHandler<FastifyError | ZodError | AppError>((err, req, reply) => {
    if (err instanceof AppError) {
      const body: ApiError = { error: { code: err.code, message: err.message } };
      return reply.status(err.statusCode).send(body);
    }
    if (err instanceof ZodError) {
      const body: ApiError = {
        error: { code: ErrorCodes.VALIDATION, message: 'Invalid request', details: err.flatten() },
      };
      return reply.status(400).send(body);
    }
    // Fastify's own errors (e.g. malformed JSON body) carry a statusCode; anything else is a bug.
    const status = err.statusCode ?? 500;
    if (status >= 500) req.log.error({ err }, 'request failed');
    const body: ApiError = {
      error: {
        code: status >= 500 ? ErrorCodes.INTERNAL : ErrorCodes.BAD_REQUEST,
        message: status >= 500 ? 'Something went wrong' : err.message,
      },
    };
    return reply.status(status).send(body);
  });

  app.setNotFoundHandler((req, reply) => {
    const body: ApiError = {
      error: { code: ErrorCodes.NOT_FOUND, message: `Route ${req.method} ${req.url} not found` },
    };
    return reply.status(404).send(body);
  });

  await app.register(healthRoutes);
  await app.register(publicRoutes);
  return app;
}

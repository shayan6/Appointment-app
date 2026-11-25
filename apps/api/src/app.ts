import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import { ZodError } from 'zod';
import { ErrorCodes, type ApiError } from '@appt/shared';
import type { Knex } from './db/knex.js';
import { healthRoutes } from './routes/health.js';

declare module 'fastify' {
  interface FastifyInstance {
    db: Knex;
  }
}

export interface AppOptions {
  db: Knex;
  corsOrigins: string[];
  logLevel?: string;
  prettyLogs?: boolean;
}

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
  await app.register(cors, { origin: opts.corsOrigins, credentials: true });

  // Every error leaves the API in the same shape: { error: { code, message } }.
  app.setErrorHandler<FastifyError | ZodError>((err, req, reply) => {
    if (err instanceof ZodError) {
      const body: ApiError = {
        error: { code: ErrorCodes.VALIDATION, message: 'Invalid request', details: err.flatten() },
      };
      return reply.status(400).send(body);
    }
    const status = err.statusCode ?? 500;
    if (status >= 500) req.log.error({ err }, 'request failed');
    const body: ApiError = {
      error: {
        code: status >= 500 ? ErrorCodes.INTERNAL : (err.code ?? 'ERROR'),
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
  return app;
}

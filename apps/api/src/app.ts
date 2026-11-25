import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import sensible from '@fastify/sensible';
import type { Knex } from '@appt/db';
import type { Redis } from 'ioredis';
import { errorHandler } from './plugins/error-handler.js';
import { healthRoutes } from './routes/health.js';

export interface AppDeps {
  db: Knex;
  redis: Redis;
}

export interface BuildAppOptions {
  deps: AppDeps;
  corsOrigins: string[];
  logLevel?: string;
  prettyLogs?: boolean;
}

declare module 'fastify' {
  interface FastifyInstance {
    deps: AppDeps;
  }
}

/** Builds the app without listening, so tests can use `app.inject()`. */
export async function buildApp(opts: BuildAppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: opts.logLevel ?? 'info',
      redact: ['req.headers.authorization', 'req.headers.cookie'],
      ...(opts.prettyLogs ? { transport: { target: 'pino-pretty' } } : {}),
    },
    // Behind a load balancer / reverse proxy in production.
    trustProxy: true,
    genReqId: () => crypto.randomUUID(),
  });

  app.decorate('deps', opts.deps);

  await app.register(helmet);
  await app.register(cors, { origin: opts.corsOrigins, credentials: true });
  await app.register(sensible);
  await app.register(errorHandler);

  await app.register(healthRoutes);

  return app;
}

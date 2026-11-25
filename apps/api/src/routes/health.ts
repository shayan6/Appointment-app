import type { FastifyPluginAsync } from 'fastify';
import type { HealthResponse } from '@appt/shared';

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/health', async (_req, reply) => {
    let database: HealthResponse['database'] = 'ok';
    try {
      await app.db.raw('select 1');
    } catch {
      database = 'down';
    }
    const body: HealthResponse = {
      status: database === 'ok' ? 'ok' : 'degraded',
      version: process.env.APP_VERSION ?? 'dev',
      uptimeSeconds: Math.round(process.uptime()),
      database,
    };
    return reply.status(database === 'ok' ? 200 : 503).send(body);
  });
};

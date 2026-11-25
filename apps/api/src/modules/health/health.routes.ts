import type { FastifyInstance } from 'fastify';
import type { HealthResponse } from '@appt/shared';

export async function healthRoutes(app: FastifyInstance) {
  app.get('/health', async (_request, reply) => {
    const database = await checkDatabase(app);
    const body: HealthResponse = {
      status: database === 'ok' ? 'ok' : 'degraded',
      version: process.env.APP_VERSION ?? 'dev',
      uptimeSeconds: Math.round(process.uptime()),
      database,
    };
    return reply.status(database === 'ok' ? 200 : 503).send(body);
  });
}

async function checkDatabase(app: FastifyInstance): Promise<HealthResponse['database']> {
  try {
    await app.db.raw('select 1');
    return 'ok';
  } catch {
    return 'down';
  }
}

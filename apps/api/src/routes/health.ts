import type { FastifyPluginAsync } from 'fastify';
import type { HealthResponse } from '@appt/contracts';

const version = process.env.APP_VERSION ?? 'dev';

async function check(fn: () => Promise<unknown>, timeoutMs = 1500): Promise<'ok' | 'down'> {
  try {
    await Promise.race([
      fn(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
    ]);
    return 'ok';
  } catch {
    return 'down';
  }
}

export const healthRoutes: FastifyPluginAsync = async (app) => {
  // Liveness: the process is up. Never touches dependencies.
  app.get('/health/live', async () => ({ status: 'ok' }));

  // Readiness: dependencies reachable. 503 tells the load balancer to stop routing here.
  app.get('/health', async (_req, reply) => {
    const [database, redis] = await Promise.all([
      check(() => app.deps.db.raw('select 1')),
      check(() => app.deps.redis.ping()),
    ]);
    const body: HealthResponse = {
      status: database === 'ok' && redis === 'ok' ? 'ok' : 'degraded',
      version,
      uptimeSeconds: Math.round(process.uptime()),
      checks: { database, redis },
    };
    return reply.status(body.status === 'ok' ? 200 : 503).send(body);
  });
};

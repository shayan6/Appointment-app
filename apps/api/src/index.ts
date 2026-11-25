import * as Sentry from '@sentry/node';
import { Redis } from 'ioredis';
import { createDb } from '@appt/db';
import { env } from './env.js';
import { buildApp } from './app.js';

if (env.SENTRY_DSN) {
  Sentry.init({ dsn: env.SENTRY_DSN, environment: env.NODE_ENV, tracesSampleRate: 0.1 });
}

const db = createDb({ connectionString: env.DATABASE_URL });
const redis = new Redis(env.REDIS_URL, { maxRetriesPerRequest: 2, lazyConnect: false });

const app = await buildApp({
  deps: { db, redis },
  corsOrigins: env.CORS_ORIGINS,
  logLevel: env.LOG_LEVEL,
  prettyLogs: env.NODE_ENV === 'development',
});

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, 'shutting down');
  const force = setTimeout(() => process.exit(1), 10_000).unref();
  try {
    await app.close(); // stop accepting requests, finish in-flight ones
    await Promise.allSettled([db.destroy(), redis.quit()]);
    clearTimeout(force);
    process.exit(0);
  } catch (err) {
    app.log.error({ err }, 'error during shutdown');
    process.exit(1);
  }
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

try {
  await app.listen({ port: env.API_PORT, host: env.API_HOST });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

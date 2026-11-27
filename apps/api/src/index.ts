import { env } from './env.js';
import { createDb } from './db/knex.js';
import { buildApp } from './app.js';
import { deleteExpiredSessionsTask } from './jobs/delete-expired-sessions.js';
import { expireHoldsTask } from './jobs/expire-holds.js';
import { startScheduler } from './jobs/scheduler.js';
import { warnAboutMissingFeatures } from './modules/features/features.service.js';

const db = createDb(env.DATABASE_URL);
const app = await buildApp({
  db,
  corsOrigins: env.CORS_ORIGINS,
  // In development the apps may run on any local port (Vite picks another if one is busy).
  allowLocalhostOrigins: env.NODE_ENV !== 'production',
  logLevel: env.LOG_LEVEL,
  prettyLogs: env.NODE_ENV === 'development',
  secureCookies: env.NODE_ENV === 'production',
});

await app.listen({ port: env.PORT, host: '0.0.0.0' });
// A check, not a requirement: the API still starts (and /health reports 503) if Postgres is down.
warnAboutMissingFeatures(db, app.log).catch((err) =>
  app.log.error({ err }, 'could not check feature flags at startup'),
);
const stopScheduler = startScheduler(app, [expireHoldsTask, deleteExpiredSessionsTask]);

// Stop timers, finish in-flight requests and close the DB pool on Ctrl+C / container stop.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    app.log.info(`${signal} received, shutting down`);
    stopScheduler();
    await app.close();
    await db.destroy();
    process.exit(0);
  });
}

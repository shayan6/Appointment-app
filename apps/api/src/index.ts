import { env } from './env.js';
import { createDb } from './db/knex.js';
import { buildApp } from './app.js';
import { expireHoldsTask } from './jobs/expire-holds.js';
import { startScheduler } from './jobs/scheduler.js';

const db = createDb(env.DATABASE_URL);
const app = await buildApp({
  db,
  corsOrigins: env.CORS_ORIGINS,
  logLevel: env.LOG_LEVEL,
  prettyLogs: env.NODE_ENV === 'development',
});

await app.listen({ port: env.PORT, host: '0.0.0.0' });
const stopScheduler = startScheduler(app, [expireHoldsTask]);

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

import { env } from './env.js';
import { createDb } from './db/knex.js';
import { buildApp } from './app.js';

const db = createDb(env.DATABASE_URL);
const app = await buildApp({
  db,
  corsOrigins: env.CORS_ORIGINS,
  logLevel: env.LOG_LEVEL,
  prettyLogs: env.NODE_ENV === 'development',
});

// Finish in-flight requests and close the DB pool on Ctrl+C / container stop.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    app.log.info(`${signal} received, shutting down`);
    await app.close();
    await db.destroy();
    process.exit(0);
  });
}

await app.listen({ port: env.PORT, host: '0.0.0.0' });

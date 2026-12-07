import { env } from './env.js';
import { createDb, createMigrationDb } from './db/knex.js';
import { warnAboutPendingMigrations } from './db/pending-migrations.js';
import { buildApp } from './app.js';
import { deleteExpiredSessionsTask } from './jobs/delete-expired-sessions.js';
import { expireHoldsTask } from './jobs/expire-holds.js';
import { startScheduler } from './jobs/scheduler.js';
import { sendMessagesTask } from './jobs/send-messages.js';
import { sendRemindersTask } from './jobs/send-reminders.js';
import { warnAboutMissingFeatures } from './modules/features/features.service.js';
import { createWhatsAppAdapter } from './modules/messaging/whatsapp.adapter.js';

const db = createDb(env.DATABASE_URL);
const app = await buildApp({
  db,
  corsOrigins: env.CORS_ORIGINS,
  // In development the apps may run on any local port (Vite picks another if one is busy).
  allowLocalhostOrigins: env.NODE_ENV !== 'production',
  logLevel: env.LOG_LEVEL,
  prettyLogs: env.NODE_ENV === 'development',
  secureCookies: env.NODE_ENV === 'production',
  bookingAppUrl: env.BOOKING_APP_URL,
  // Channels left out are fake (logged, not sent). SMS stays fake until a provider is chosen.
  messageAdapters:
    env.WHATSAPP_PROVIDER === 'cloud-api'
      ? {
          whatsapp: createWhatsAppAdapter({
            phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID ?? '',
            accessToken: env.WHATSAPP_ACCESS_TOKEN ?? '',
            apiVersion: env.WHATSAPP_API_VERSION,
          }),
        }
      : {},
});

app.log.info(
  {
    nodeEnv: env.NODE_ENV,
    port: env.PORT,
    host: env.HOST,
    database: describeDatabase(env.DATABASE_URL),
    messages: { whatsapp: env.WHATSAPP_PROVIDER, sms: env.SMS_PROVIDER },
  },
  'starting API',
);
await listen();
app.log.info({ addresses: app.addresses() }, `API ready: http://localhost:${env.PORT}/health`);
// A check, not a requirement: the API still starts (and /health reports 503) if Postgres is down.
warnAboutMissingFeatures(db, app.log).catch((err) =>
  app.log.error({ err }, 'could not check feature flags at startup'),
);
const migrationDb = createMigrationDb(env.DATABASE_URL);
warnAboutPendingMigrations(migrationDb, app.log)
  .catch((err) => app.log.error({ err }, 'could not check migrations at startup'))
  .finally(() => void migrationDb.destroy());
const stopScheduler = startScheduler(app, [
  expireHoldsTask,
  deleteExpiredSessionsTask,
  sendMessagesTask,
  sendRemindersTask,
]);

/**
 * Listens on IPv6 and IPv4 ('::'), so http://localhost reaches this API even when browsers
 * try IPv6 first. Where IPv6 is switched off (some servers and containers), IPv4 only.
 */
async function listen(): Promise<void> {
  try {
    try {
      await app.listen({ port: env.PORT, host: env.HOST });
    } catch (err) {
      if (env.HOST !== '::' || !hasErrorCode(err, 'EAFNOSUPPORT')) throw err;
      app.log.warn('IPv6 is not available here; listening on IPv4 only');
      await app.listen({ port: env.PORT, host: '0.0.0.0' });
    }
  } catch (err) {
    if (hasErrorCode(err, 'EADDRINUSE')) {
      app.log.fatal(
        `Port ${env.PORT} is already used by another program, so the API can't start. ` +
          `Find it with: netstat -ano | findstr :${env.PORT} (Windows) or lsof -i :${env.PORT} (Mac/Linux), ` +
          `stop it, or set PORT and VITE_API_URL in .env to another port.`,
      );
    } else {
      app.log.fatal({ err }, 'the API could not start');
    }
    await db.destroy();
    process.exit(1);
  }
}

/** "postgres://appt:secret@localhost:5433/appt" → "localhost:5433/appt" (no password in logs). */
function describeDatabase(url: string): string {
  try {
    const { hostname, port, pathname } = new URL(url);
    return `${hostname}:${port || 5432}${pathname}`;
  } catch {
    return 'invalid DATABASE_URL';
  }
}

function hasErrorCode(err: unknown, code: string): boolean {
  return typeof err === 'object' && err !== null && (err as { code?: string }).code === code;
}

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

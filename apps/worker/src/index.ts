import * as Sentry from '@sentry/node';
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import { pino } from 'pino';
import { createDb } from '@appt/db';
import { env } from './env.js';
import { QueueNames } from './queues.js';

const log = pino({
  level: env.LOG_LEVEL,
  ...(env.NODE_ENV === 'development' ? { transport: { target: 'pino-pretty' } } : {}),
});

if (env.SENTRY_DSN) Sentry.init({ dsn: env.SENTRY_DSN, environment: env.NODE_ENV });

// BullMQ workers need maxRetriesPerRequest: null (blocking commands).
const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
const db = createDb({ connectionString: env.DATABASE_URL, pool: { max: env.WORKER_CONCURRENCY } });

const systemQueue = new Queue(QueueNames.system, { connection });

// Heartbeat every minute: proves the worker is consuming. Later jobs follow the same pattern.
await systemQueue.upsertJobScheduler('heartbeat', { every: 60_000 }, { name: 'heartbeat' });

const systemWorker = new Worker(
  QueueNames.system,
  async (job) => {
    switch (job.name) {
      case 'heartbeat':
        await db.raw('select 1');
        log.debug('heartbeat ok');
        return;
      default:
        throw new Error(`Unknown job: ${job.name}`);
    }
  },
  { connection, concurrency: env.WORKER_CONCURRENCY },
);

systemWorker.on('failed', (job, err) => {
  log.error({ err, jobId: job?.id, name: job?.name }, 'job failed');
  Sentry.captureException(err);
});

log.info({ queues: Object.values(QueueNames) }, 'worker started');

async function shutdown(signal: string) {
  log.info({ signal }, 'shutting down worker');
  const force = setTimeout(() => process.exit(1), 15_000).unref();
  await systemWorker.close(); // waits for running jobs to finish
  await systemQueue.close();
  await Promise.allSettled([db.destroy(), connection.quit()]);
  clearTimeout(force);
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

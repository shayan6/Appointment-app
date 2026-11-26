import { expireStaleHolds } from '../modules/bookings/bookings.repository.js';
import type { ScheduledTask } from './scheduler.js';

/**
 * Releases holds whose 10 minutes have run out. Creating a hold also does this
 * for its own business; this task keeps the rest of the data tidy.
 */
export const expireHoldsTask: ScheduledTask = {
  name: 'expire-holds',
  intervalMs: 60_000,
  async run(app) {
    const expired = await expireStaleHolds(app.db, new Date());
    if (expired.length > 0) app.log.info({ count: expired.length }, 'expired stale holds');
  },
};

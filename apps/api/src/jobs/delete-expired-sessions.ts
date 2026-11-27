import { deleteExpiredSessions } from '../modules/auth/auth.repository.js';
import type { ScheduledTask } from './scheduler.js';

/** Removes dashboard sessions that ran out. Expired ones are already refused; this keeps the table small. */
export const deleteExpiredSessionsTask: ScheduledTask = {
  name: 'delete-expired-sessions',
  intervalMs: 60 * 60_000,
  async run(app) {
    const count = await deleteExpiredSessions(app.db, new Date());
    if (count > 0) app.log.info({ count }, 'deleted expired sessions');
  },
};

import type { ScheduledTask } from './scheduler.js';

/**
 * Sends the day-before reminders that are due, and retries failed ones. Once a
 * minute is plenty: reminders are set for a time of day, not to the second.
 */
export const sendRemindersTask: ScheduledTask = {
  name: 'send-reminders',
  intervalMs: 60_000,
  async run(app) {
    const handled = await app.reminders.sendDueReminders();
    if (handled > 0) app.log.info({ count: handled }, 'handled due reminders');
  },
};

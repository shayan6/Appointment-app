import type { ScheduledTask } from './scheduler.js';

/**
 * Sends queued messages (confirmations, change notices) and retries failed
 * ones. Every few seconds, so a confirmation arrives while the customer is
 * still looking at the booking screen.
 */
export const sendMessagesTask: ScheduledTask = {
  name: 'send-messages',
  intervalMs: 5_000,
  async run(app) {
    const handled = await app.messaging.sendDueMessages();
    if (handled > 0) app.log.info({ count: handled }, 'sent queued messages');
  },
};

import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { sendMessagesTask } from '../../../src/jobs/send-messages.js';

/** Just the parts of the app the task uses. */
function fakeApp(handled: number) {
  const sendDueMessages = vi.fn(async () => handled);
  const info = vi.fn();
  const app = { messaging: { sendDueMessages }, log: { info } } as unknown as FastifyInstance;
  return { app, sendDueMessages, info };
}

describe('send-messages task', () => {
  it('runs every few seconds, so a confirmation arrives while the customer is still there', () => {
    expect(sendMessagesTask.intervalMs).toBeLessThanOrEqual(10_000);
  });

  it('sends what is due and logs how many', async () => {
    const { app, sendDueMessages, info } = fakeApp(3);
    await sendMessagesTask.run(app);
    expect(sendDueMessages).toHaveBeenCalledOnce();
    expect(info).toHaveBeenCalledWith({ count: 3 }, 'sent queued messages');
  });

  it('stays quiet when nothing was due', async () => {
    const { app, info } = fakeApp(0);
    await sendMessagesTask.run(app);
    expect(info).not.toHaveBeenCalled();
  });
});

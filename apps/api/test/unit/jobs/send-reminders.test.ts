import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { sendRemindersTask } from '../../../src/jobs/send-reminders.js';

function fakeApp(handled: number) {
  const sendDueReminders = vi.fn(async () => handled);
  const info = vi.fn();
  const app = { reminders: { sendDueReminders }, log: { info } } as unknown as FastifyInstance;
  return { app, sendDueReminders, info };
}

describe('send-reminders task', () => {
  it('runs every minute', () => {
    expect(sendRemindersTask.intervalMs).toBe(60_000);
  });

  it('handles what is due and logs how many', async () => {
    const { app, sendDueReminders, info } = fakeApp(2);
    await sendRemindersTask.run(app);
    expect(sendDueReminders).toHaveBeenCalledOnce();
    expect(info).toHaveBeenCalledWith({ count: 2 }, 'handled due reminders');
  });

  it('stays quiet when nothing was due', async () => {
    const { app, info } = fakeApp(0);
    await sendRemindersTask.run(app);
    expect(info).not.toHaveBeenCalled();
  });
});

import type { FastifyInstance } from 'fastify';

export type ScheduledTask = {
  name: string;
  intervalMs: number;
  run: (app: FastifyInstance) => Promise<void>;
};

/**
 * Runs background tasks on a timer inside the API process (no queue needed at this size).
 * A task never overlaps itself: if a run takes longer than the interval, the next tick is skipped.
 * Returns a function that stops all tasks.
 */
export function startScheduler(app: FastifyInstance, tasks: ScheduledTask[]): () => void {
  const timers = tasks.map((task) => {
    let isRunning = false;

    async function tick() {
      if (isRunning) return;
      isRunning = true;
      try {
        await task.run(app);
      } catch (err) {
        app.log.error({ err, task: task.name }, 'scheduled task failed');
      } finally {
        isRunning = false;
      }
    }

    return setInterval(() => void tick(), task.intervalMs);
  });

  return function stopScheduler() {
    for (const timer of timers) clearInterval(timer);
  };
}

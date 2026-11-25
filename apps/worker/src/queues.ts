/**
 * Queue names shared by producers (API) and consumers (this worker).
 * Phase 1 adds `holds` (expire unconfirmed holds), Phase 5 adds `reminders` and `webhooks`.
 */
export const QueueNames = {
  system: 'system',
} as const;

export type QueueName = (typeof QueueNames)[keyof typeof QueueNames];

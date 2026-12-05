import { z } from 'zod';
import { appointmentStatus, reminderState } from './appointments';
import { customerLanguage } from './languages';
import { reminderChannel, reminderSendTime } from './reminders';
import { localDate } from './slots';

/** Contracts for the dashboard's reminder settings and status (phase D4). */

// ── Settings ────────────────────────────────────────────────────────────

/** GET/PUT /reminder-settings */
export const reminderSettings = z.object({
  /**
   * The channels the platform allows this business, each with whether the owner
   * offers it to customers. Channels the platform has switched off aren't listed.
   */
  channels: z.array(z.object({ channel: reminderChannel, isOn: z.boolean() })),
  sendTime: reminderSendTime,
  /** For messages to customers whose own language isn't known (dashboard bookings). */
  messageLanguage: customerLanguage,
});

/** PUT /reminder-settings */
export const updateReminderSettingsRequest = z.object({
  /** The channels to offer customers; each must be allowed by the platform. */
  channels: z
    .array(reminderChannel)
    .max(3)
    .transform((channels) => [...new Set(channels)]),
  sendTime: reminderSendTime,
  messageLanguage: customerLanguage,
});

/** GET /reminder-settings/preview */
export const reminderPreviewQuery = z.object({
  channel: reminderChannel,
  /** The business's message language unless given. */
  language: customerLanguage.optional(),
});

export const reminderPreview = z.object({
  channel: reminderChannel,
  language: customerLanguage,
  /** The reminder as a customer gets it, filled in with an example booking. */
  text: z.string(),
});

// ── A day's reminders ───────────────────────────────────────────────────

/** GET /reminders: the reminders for one day's appointments (tomorrow unless a date is given) */
export const remindersQuery = z.object({ date: localDate.optional() });

export const dayReminder = z.object({
  id: z.string().uuid(),
  channel: reminderChannel,
  status: reminderState,
  sendAt: z.string().datetime(),
  sentAt: z.string().datetime().nullable(),
  attempts: z.number().int().nonnegative(),
  /** Why it failed or was skipped. */
  lastError: z.string().nullable(),
  appointment: z.object({
    id: z.string().uuid(),
    refCode: z.string(),
    startsAt: z.string().datetime(),
    status: appointmentStatus,
    serviceName: z.string(),
    customerName: z.string(),
    customerPhone: z.string(),
  }),
});

export const remindersResponse = z.object({
  date: localDate,
  timezone: z.string(),
  reminders: z.array(dayReminder),
});

export type ReminderSettings = z.infer<typeof reminderSettings>;
export type UpdateReminderSettingsRequest = z.infer<typeof updateReminderSettingsRequest>;
export type ReminderPreviewQuery = z.infer<typeof reminderPreviewQuery>;
export type ReminderPreview = z.infer<typeof reminderPreview>;
export type RemindersQuery = z.infer<typeof remindersQuery>;
export type DayReminder = z.infer<typeof dayReminder>;
export type RemindersResponse = z.infer<typeof remindersResponse>;

import type { CustomerLanguage, ReminderChannel, ReminderSendTime } from '@appt/shared';

/**
 * Row types for each table, in camelCase (createDb() maps to snake_case).
 * Registering them on Knex's `Tables` makes `db('businesses')` typed.
 * Add a row type here with each new table.
 */

export type BusinessRow = {
  id: string;
  slug: string;
  name: string;
  logoUrl: string | null;
  address: string | null;
  phone: string | null;
  timezone: string;
  /** When reminders go out, in the business's time zone. */
  reminderSendTime: ReminderSendTime;
  /** Messages to customers whose own language isn't known (dashboard bookings) use this. */
  messageLanguage: CustomerLanguage;
  /** The reminder channels the owner offers, within what the platform allows. */
  reminderChannels: ReminderChannel[];
  createdAt: Date;
  updatedAt: Date;
};

export type ServiceRow = {
  id: string;
  businessId: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceMinor: number;
  currency: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
};

export type UserRole = 'owner' | 'platform_admin';

export type UserRow = {
  id: string;
  businessId: string | null;
  email: string;
  name: string;
  passwordHash: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
};

export type SessionRow = {
  tokenHash: string;
  userId: string;
  expiresAt: Date;
  createdAt: Date;
  lastSeenAt: Date;
};

export type OpeningHoursRow = {
  id: string;
  businessId: string;
  /** ISO weekday: 1 = Monday ... 7 = Sunday */
  weekday: number;
  /** Local time, "HH:MM:SS" as returned by Postgres */
  opensAt: string;
  closesAt: string;
};

export type TimeOffRow = {
  id: string;
  businessId: string;
  startsAt: Date;
  endsAt: Date;
  reason: string | null;
  createdAt: Date;
};

export type CustomerRow = {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  createdAt: Date;
  updatedAt: Date;
};

export type AppointmentStatus =
  'held' | 'confirmed' | 'cancelled' | 'completed' | 'no_show' | 'expired';

export type { ReminderChannel } from '@appt/shared';

export type AppointmentRow = {
  id: string;
  businessId: string;
  serviceId: string;
  customerId: string | null;
  staffId: string | null;
  /** tstzrange as text, e.g. '["2026-12-01 09:00:00+00","2026-12-01 09:30:00+00")'. Use bookings.repository helpers to read it. */
  during: string;
  status: AppointmentStatus;
  holdExpiresAt: Date | null;
  refCode: string | null;
  manageTokenHash: string | null;
  priceMinor: number;
  currency: string;
  reminderChannels: ReminderChannel[];
  /** The customer's messages are in this language. */
  language: CustomerLanguage;
  notes: string | null;
  cancelReason: string | null;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type AppointmentEventType =
  'held' | 'confirmed' | 'cancelled' | 'rescheduled' | 'completed' | 'no_show' | 'expired';

export type Actor = 'customer' | 'owner' | 'system';

export type AppointmentEventRow = {
  id: string;
  appointmentId: string;
  businessId: string;
  type: AppointmentEventType;
  actor: Actor;
  actorUserId: string | null;
  data: Record<string, unknown> | null;
  createdAt: Date;
};

export type ReminderStatus =
  'scheduled' | 'sent' | 'delivered' | 'answered' | 'failed' | 'skipped' | 'cancelled';

export type ReminderRow = {
  id: string;
  appointmentId: string;
  businessId: string;
  channel: ReminderChannel;
  sendAt: Date;
  status: ReminderStatus;
  attempts: number;
  lastError: string | null;
  providerMessageId: string | null;
  sentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type MessageKind = 'booking_confirmed' | 'booking_cancelled' | 'booking_moved';

/** Channels that carry text messages. Voice calls are reminders only (phase B6). */
export type MessageChannel = 'whatsapp' | 'sms';

/** pending covers waiting for a retry too; failed means every attempt failed. */
export type MessageStatus = 'pending' | 'sent' | 'failed';

export type MessageRow = {
  id: string;
  businessId: string;
  appointmentId: string;
  kind: MessageKind;
  channel: MessageChannel;
  /** +923001234567 */
  toPhone: string;
  language: CustomerLanguage;
  /** The text as sent by SMS. */
  body: string;
  /** The values that fill the WhatsApp template, in order. */
  params: string[];
  status: MessageStatus;
  attempts: number;
  nextAttemptAt: Date;
  lastError: string | null;
  providerMessageId: string | null;
  sentAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type FeatureRow = {
  key: string;
  description: string;
  /** What a business gets unless it has its own setting. */
  defaultEnabled: boolean;
  createdAt: Date;
};

/** A business's own on/off setting for a feature. */
export type BusinessFeatureRow = {
  businessId: string;
  featureKey: string;
  enabled: boolean;
  updatedBy: string | null;
  updatedAt: Date;
};

export type FeatureAuditLogRow = {
  id: string;
  businessId: string | null;
  featureKey: string;
  /** null = no own setting (the default applied) */
  oldValue: boolean | null;
  newValue: boolean | null;
  changedBy: string | null;
  changedVia: string;
  createdAt: Date;
};

declare module 'knex/types/tables' {
  // Module augmentation has to use `interface` (declaration merging).
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Tables {
    businesses: BusinessRow;
    services: ServiceRow;
    users: UserRow;
    sessions: SessionRow;
    opening_hours: OpeningHoursRow;
    time_off: TimeOffRow;
    customers: CustomerRow;
    appointments: AppointmentRow;
    appointment_events: AppointmentEventRow;
    reminders: ReminderRow;
    messages: MessageRow;
    features: FeatureRow;
    business_features: BusinessFeatureRow;
    feature_audit_log: FeatureAuditLogRow;
  }
}

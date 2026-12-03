import { z } from 'zod';
import { money } from './booking-page';
import { customerName, customerPhone } from './booking';
import { customerLanguage } from './languages';
import { reminderChannel } from './reminders';
import { localDate, slotDay } from './slots';

/** Contracts for the dashboard's appointments and customers (phase D3). */

// ── Statuses and the changes allowed between them ───────────────────────

/** Statuses an owner sees. Holds and expired holds never reach the dashboard. */
export const APPOINTMENT_STATUSES = ['confirmed', 'completed', 'no_show', 'cancelled'] as const;

export const appointmentStatus = z.enum(APPOINTMENT_STATUSES);

export type AppointmentStatus = z.infer<typeof appointmentStatus>;

/** Statuses an owner can set with PATCH /appointments/:id. */
export const STATUS_CHANGE_TARGETS = ['cancelled', 'completed', 'no_show'] as const;

export type StatusChangeTarget = (typeof STATUS_CHANGE_TARGETS)[number];

/**
 * Changes allowed from each status. Completed and no-show can be corrected
 * into each other; cancelled is final.
 */
export const ALLOWED_STATUS_CHANGES: Record<AppointmentStatus, readonly StatusChangeTarget[]> = {
  confirmed: ['cancelled', 'completed', 'no_show'],
  completed: ['no_show'],
  no_show: ['completed'],
  cancelled: [],
};

/** Whether `to` is allowed now. Completed and no-show only make sense once it has started. */
export function canChangeStatus(
  appointment: { status: AppointmentStatus; startsAt: Date },
  to: StatusChangeTarget,
  now: Date,
): boolean {
  if (!ALLOWED_STATUS_CHANGES[appointment.status].includes(to)) return false;
  return to === 'cancelled' || now >= appointment.startsAt;
}

export type AppointmentAction = StatusChangeTarget | 'reschedule';

/** The buttons to offer for an appointment, in the order to show them. */
export function availableActions(
  appointment: { status: AppointmentStatus; startsAt: Date },
  now: Date,
): AppointmentAction[] {
  const actions: AppointmentAction[] = [];
  for (const to of ['completed', 'no_show'] as const) {
    if (canChangeStatus(appointment, to, now)) actions.push(to);
  }
  if (appointment.status === 'confirmed') actions.push('reschedule');
  if (canChangeStatus(appointment, 'cancelled', now)) actions.push('cancelled');
  return actions;
}

// ── Appointments ────────────────────────────────────────────────────────

/**
 * A reminder's progress. null when there's no reminder for that channel: booked
 * too late for one, or a voice call (phase B6).
 */
export const reminderState = z.enum([
  'scheduled',
  'sent',
  'delivered',
  'answered',
  'failed',
  'skipped',
  'cancelled',
]);

export const appointmentReminder = z.object({
  channel: reminderChannel,
  status: reminderState.nullable(),
});

export const appointmentCustomer = z.object({
  id: z.string().uuid(),
  name: z.string(),
  /** As stored: +923001234567 */
  phone: z.string(),
});

export const ownerAppointment = z.object({
  id: z.string().uuid(),
  /** e.g. "K7P-4QX" */
  refCode: z.string(),
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime(),
  status: appointmentStatus,
  service: z.object({ id: z.string().uuid(), name: z.string() }),
  customer: appointmentCustomer,
  /** Price when booked; later price changes don't rewrite it. */
  price: money,
  notes: z.string().nullable(),
  cancelReason: z.string().nullable(),
  /** One entry per channel the customer chose. */
  reminders: z.array(appointmentReminder),
});

/** GET /appointments?date= */
export const appointmentsQuery = z.object({
  /** Defaults to today in the business's time zone. */
  date: localDate.optional(),
});

export const appointmentsResponse = z.object({
  date: localDate,
  timezone: z.string(),
  appointments: z.array(ownerAppointment),
});

export const appointmentEventType = z.enum([
  'held',
  'confirmed',
  'cancelled',
  'rescheduled',
  'completed',
  'no_show',
  'expired',
]);

export const appointmentEvent = z.object({
  type: appointmentEventType,
  actor: z.enum(['customer', 'owner', 'system']),
  /** The owner's name when an owner made the change. */
  actorName: z.string().nullable(),
  at: z.string().datetime(),
  /** e.g. { reason } for a cancellation, { from, to } for a reschedule, { source: 'dashboard' } for a manual booking. */
  data: z.record(z.unknown()).nullable(),
});

/** GET /appointments/:id, and the answer to every change */
export const appointmentDetail = ownerAppointment.extend({
  timezone: z.string(),
  bookedAt: z.string().datetime().nullable(),
  history: z.array(appointmentEvent),
});

/** PATCH /appointments/:id */
export const statusChangeRequest = z.object({
  status: z.enum(STATUS_CHANGE_TARGETS),
  /** Only kept for cancellations. */
  reason: z
    .string()
    .trim()
    .max(300)
    .nullish()
    .transform((value) => (value ? value : null)),
});

/** POST /appointments/:id/reschedule */
export const rescheduleRequest = z.object({
  startsAt: z.string().datetime(),
});

/** POST /appointments: a booking the owner takes by phone or for a walk-in */
export const manualBookingRequest = z.object({
  serviceId: z.string().uuid(),
  startsAt: z.string().datetime(),
  name: customerName,
  phone: customerPhone,
  reminderChannels: z
    .array(reminderChannel)
    .max(3)
    .default([])
    .transform((channels) => [...new Set(channels)]),
  notes: z
    .string()
    .trim()
    .max(500)
    .nullish()
    .transform((value) => (value ? value : null)),
  /** The language for the customer's messages. The business's message language unless given. */
  language: customerLanguage.optional(),
});

// ── Slots for the owner ─────────────────────────────────────────────────

/** GET /slots: one day's slots, for a new booking or a reschedule */
export const ownerSlotsQuery = z.object({
  serviceId: z.string().uuid(),
  date: localDate,
  /** When rescheduling: the appointment being moved, so its own time counts as free. */
  appointmentId: z.string().uuid().optional(),
});

export const ownerSlotsResponse = z.object({
  timezone: z.string(),
  day: slotDay,
});

// ── Customers ───────────────────────────────────────────────────────────

/** GET /customers?search= */
export const customersQuery = z.object({
  /** Part of a name, or of a phone number in any format ("0300 12", "+92300"). */
  search: z.string().trim().max(100).optional(),
});

export const customerSummary = appointmentCustomer.extend({
  /** Bookings that weren't cancelled, past and upcoming */
  appointmentCount: z.number().int().nonnegative(),
  /** The latest appointment that has started and wasn't cancelled or missed */
  lastVisitAt: z.string().datetime().nullable(),
  /** The next confirmed appointment */
  nextAppointmentAt: z.string().datetime().nullable(),
});

export const customersResponse = z.object({
  customers: z.array(customerSummary),
  /** True when there were more matches than shown; search more precisely. */
  hasMore: z.boolean(),
});

/** GET /customers/:id */
export const customerDetail = z.object({
  customer: customerSummary,
  timezone: z.string(),
  /** Newest first */
  appointments: z.array(ownerAppointment),
});

export type AppointmentReminder = z.infer<typeof appointmentReminder>;
export type ReminderState = z.infer<typeof reminderState>;
export type OwnerAppointment = z.infer<typeof ownerAppointment>;
export type AppointmentsQuery = z.input<typeof appointmentsQuery>;
export type AppointmentsResponse = z.infer<typeof appointmentsResponse>;
export type AppointmentEventType = z.infer<typeof appointmentEventType>;
export type AppointmentEvent = z.infer<typeof appointmentEvent>;
export type AppointmentDetail = z.infer<typeof appointmentDetail>;
export type StatusChangeRequest = z.input<typeof statusChangeRequest>;
export type RescheduleRequest = z.infer<typeof rescheduleRequest>;
export type ManualBookingRequest = z.input<typeof manualBookingRequest>;
export type OwnerSlotsQuery = z.infer<typeof ownerSlotsQuery>;
export type OwnerSlotsResponse = z.infer<typeof ownerSlotsResponse>;
export type CustomersQuery = z.input<typeof customersQuery>;
export type CustomerSummary = z.infer<typeof customerSummary>;
export type CustomersResponse = z.infer<typeof customersResponse>;
export type CustomerDetail = z.infer<typeof customerDetail>;

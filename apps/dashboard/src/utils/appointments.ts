import type {
  AppointmentAction,
  AppointmentEvent,
  AppointmentStatus,
  ReminderChannel,
  ReminderState,
} from '@appt/shared';
import { formatDateTime } from './format';

/** antd Tag colours: blue upcoming, green done, orange missed, grey cancelled. */
export const STATUS_DISPLAY: Record<AppointmentStatus, { label: string; color: string }> = {
  confirmed: { label: 'Booked', color: 'processing' },
  completed: { label: 'Completed', color: 'success' },
  no_show: { label: 'No-show', color: 'warning' },
  cancelled: { label: 'Cancelled', color: 'default' },
};

export const CHANNEL_LABELS: Record<ReminderChannel, string> = {
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  voice: 'Voice call',
};

type BadgeStatus = 'default' | 'processing' | 'success' | 'error' | 'warning';

/**
 * A reminder's progress as an antd Badge. null: no reminder for that channel
 * (booked too late for one, or a voice call, which comes later).
 */
export function reminderDisplay(state: ReminderState | null): {
  label: string;
  badge: BadgeStatus;
} {
  switch (state) {
    case null:
      return { label: 'No reminder', badge: 'default' };
    case 'scheduled':
      return { label: 'Scheduled', badge: 'processing' };
    case 'sent':
      return { label: 'Sent', badge: 'processing' };
    case 'delivered':
      return { label: 'Delivered', badge: 'success' };
    case 'answered':
      return { label: 'Answered', badge: 'success' };
    case 'failed':
      return { label: 'Failed', badge: 'error' };
    case 'skipped':
      return { label: 'Skipped', badge: 'default' };
    case 'cancelled':
      return { label: 'Cancelled', badge: 'default' };
  }
}

export const ACTION_LABELS: Record<AppointmentAction, string> = {
  completed: 'Mark completed',
  no_show: 'Mark no-show',
  reschedule: 'Reschedule',
  cancelled: 'Cancel appointment',
};

/** One line of an appointment's history: "Moved from Tue, 1 Dec, 10:00 am to … by Dr. Sana". */
export function describeEvent(event: AppointmentEvent, timeZone: string): string {
  const by = whoDid(event);
  const reason = typeof event.data?.reason === 'string' ? `: ${event.data.reason}` : '';

  switch (event.type) {
    case 'held':
      return 'The customer chose this time';
    case 'confirmed':
      return event.data?.source === 'dashboard' ? `Booked by ${by}` : 'Booked by the customer';
    case 'rescheduled': {
      const { from, to } = event.data ?? {};
      if (typeof from !== 'string' || typeof to !== 'string') return `Moved by ${by}`;
      return `Moved from ${formatDateTime(from, timeZone)} to ${formatDateTime(to, timeZone)} by ${by}`;
    }
    case 'cancelled':
      return `Cancelled by ${by}${reason}`;
    case 'completed':
      return `Marked completed by ${by}`;
    case 'no_show':
      return `Marked as no-show by ${by}`;
    case 'expired':
      return 'The held time ran out';
  }
}

function whoDid(event: AppointmentEvent): string {
  if (event.actor === 'customer') return 'the customer';
  if (event.actor === 'system') return 'the system';
  return event.actorName ?? 'the owner';
}

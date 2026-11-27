import type { MessageKey } from '../../i18n/messages';

/** The five steps of the booking flow, in order. */
export const BOOKING_STEPS = ['service', 'dateTime', 'details', 'confirm', 'done'] as const;

export type BookingStep = (typeof BOOKING_STEPS)[number];

export const STEP_TITLES: Record<BookingStep, MessageKey> = {
  service: 'steps.service',
  dateTime: 'steps.dateTime',
  details: 'steps.details',
  confirm: 'steps.confirm',
  done: 'steps.done',
};

export function stepNumber(step: BookingStep): number {
  return BOOKING_STEPS.indexOf(step) + 1;
}

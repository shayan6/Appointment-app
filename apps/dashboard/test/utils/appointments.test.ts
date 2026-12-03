import { describe, expect, it } from 'vitest';
import type { AppointmentEvent } from '@appt/shared';
import { describeEvent, reminderDisplay } from '../../src/utils/appointments';
import { plain } from '../render';

function event(overrides: Partial<AppointmentEvent>): AppointmentEvent {
  return {
    type: 'confirmed',
    actor: 'customer',
    actorName: null,
    at: '2026-11-28T09:00:00.000Z',
    data: null,
    ...overrides,
  };
}

describe('describeEvent', () => {
  it('says who booked, the customer or the owner', () => {
    expect(describeEvent(event({}), 'Asia/Karachi')).toBe('Booked by the customer');
    expect(
      describeEvent(
        event({ actor: 'owner', actorName: 'Sana Malik', data: { source: 'dashboard' } }),
        'Asia/Karachi',
      ),
    ).toBe('Booked by Sana Malik');
  });

  it('shows a move in the business time zone, and a cancellation with its reason', () => {
    const moved = event({
      type: 'rescheduled',
      actor: 'owner',
      actorName: 'Sana Malik',
      data: { from: '2026-12-01T05:00:00.000Z', to: '2026-12-02T10:00:00.000Z' },
    });
    expect(plain(describeEvent(moved, 'Asia/Karachi'))).toBe(
      'Moved from Tue, 1 Dec, 10:00 am to Wed, 2 Dec, 3:00 pm by Sana Malik',
    );
    const cancelled = event({ type: 'cancelled', actor: 'owner', data: { reason: 'Ill' } });
    expect(describeEvent(cancelled, 'Asia/Karachi')).toBe('Cancelled by the owner: Ill');
  });
});

describe('reminderDisplay', () => {
  it('shows channels without a reminder plainly, and failures in red', () => {
    expect(reminderDisplay(null)).toEqual({ label: 'No reminder', badge: 'default' });
    expect(reminderDisplay('scheduled')).toEqual({ label: 'Scheduled', badge: 'processing' });
    expect(reminderDisplay('skipped')).toEqual({ label: 'Skipped', badge: 'default' });
    expect(reminderDisplay('failed')).toEqual({ label: 'Failed', badge: 'error' });
    expect(reminderDisplay('delivered').badge).toBe('success');
  });
});

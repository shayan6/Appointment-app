import { describe, expect, it } from 'vitest';
import { availableActions, canChangeStatus } from '../src/appointments';

const startsAt = new Date('2026-12-01T09:00:00Z');
const before = new Date('2026-12-01T08:00:00Z');
const after = new Date('2026-12-01T09:30:00Z');

describe('canChangeStatus', () => {
  it('lets a confirmed appointment be cancelled at any time', () => {
    expect(canChangeStatus({ status: 'confirmed', startsAt }, 'cancelled', before)).toBe(true);
    expect(canChangeStatus({ status: 'confirmed', startsAt }, 'cancelled', after)).toBe(true);
  });

  it('marks completed or no-show only once the appointment has started', () => {
    expect(canChangeStatus({ status: 'confirmed', startsAt }, 'completed', before)).toBe(false);
    expect(canChangeStatus({ status: 'confirmed', startsAt }, 'completed', startsAt)).toBe(true);
    expect(canChangeStatus({ status: 'confirmed', startsAt }, 'no_show', after)).toBe(true);
  });

  it('lets completed and no-show be corrected into each other', () => {
    expect(canChangeStatus({ status: 'completed', startsAt }, 'no_show', after)).toBe(true);
    expect(canChangeStatus({ status: 'no_show', startsAt }, 'completed', after)).toBe(true);
    expect(canChangeStatus({ status: 'completed', startsAt }, 'cancelled', after)).toBe(false);
  });

  it('treats cancelled as final', () => {
    for (const to of ['cancelled', 'completed', 'no_show'] as const) {
      expect(canChangeStatus({ status: 'cancelled', startsAt }, to, after)).toBe(false);
    }
  });
});

describe('availableActions', () => {
  it('offers reschedule and cancel before an appointment starts', () => {
    expect(availableActions({ status: 'confirmed', startsAt }, before)).toEqual([
      'reschedule',
      'cancelled',
    ]);
  });

  it('offers completed and no-show once it has started', () => {
    expect(availableActions({ status: 'confirmed', startsAt }, after)).toEqual([
      'completed',
      'no_show',
      'reschedule',
      'cancelled',
    ]);
  });

  it('offers only the correction for a finished appointment, and nothing for a cancelled one', () => {
    expect(availableActions({ status: 'completed', startsAt }, after)).toEqual(['no_show']);
    expect(availableActions({ status: 'cancelled', startsAt }, after)).toEqual([]);
  });
});

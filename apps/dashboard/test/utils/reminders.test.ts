import { describe, expect, it } from 'vitest';
import { REMINDER_SEND_TIMES } from '@appt/shared';
import { LANGUAGE_LABELS, SEND_TIME_LABELS, SEND_TIME_ORDER } from '../../src/utils/reminders';

describe('reminder labels', () => {
  it('offers every send time, the default first', () => {
    expect([...SEND_TIME_ORDER].sort()).toEqual([...REMINDER_SEND_TIMES].sort());
    expect(SEND_TIME_ORDER[0]).toBe('day_before_18');
    expect(SEND_TIME_LABELS.day_before_18).toBe('18:00 the day before');
  });

  it('names each language in English and in itself', () => {
    expect(LANGUAGE_LABELS).toEqual({ en: 'English', ur: 'Urdu (اردو)' });
  });
});

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_REMINDER_SEND_TIME,
  REMINDER_SEND_TIMES,
  enabledReminderChannels,
  reminderSendTime,
} from '../src/reminders';

describe('reminder send times', () => {
  it('offers 24 hours before, and 10:00 or 18:00 the day before, with 18:00 as the default', () => {
    expect(REMINDER_SEND_TIMES).toEqual(['24_hours_before', 'day_before_10', 'day_before_18']);
    expect(DEFAULT_REMINDER_SEND_TIME).toBe('day_before_18');
  });

  it('refuses any other send time', () => {
    expect(reminderSendTime.safeParse('day_before_20').success).toBe(false);
  });
});

describe('enabledReminderChannels', () => {
  it('offers the channels whose feature is on, in a fixed order', () => {
    expect(enabledReminderChannels(['reminders.sms', 'reminders.whatsapp'])).toEqual([
      'whatsapp',
      'sms',
    ]);
    expect(enabledReminderChannels([])).toEqual([]);
  });
});

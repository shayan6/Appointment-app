import { describe, expect, it } from 'vitest';
import {
  reminderSendAt,
  withinSendingHours,
} from '../../../../src/modules/reminders/reminder-times.js';

const KARACHI = 'Asia/Karachi'; // UTC+5, no daylight saving

/** A Karachi clock time as an instant: karachi('2026-12-03 10:30'). */
function karachi(localDateTime: string): Date {
  return new Date(`${localDateTime.replace(' ', 'T')}:00+05:00`);
}

const earlyNow = karachi('2026-11-25 09:00');

describe('reminderSendAt', () => {
  it('sends at 18:00 the day before by default setting', () => {
    expect(
      reminderSendAt({
        startsAt: karachi('2026-12-03 10:30'),
        sendTime: 'day_before_18',
        timezone: KARACHI,
        now: earlyNow,
      }),
    ).toEqual(karachi('2026-12-02 18:00'));
  });

  it('sends at 10:00 the day before when the business chose that', () => {
    expect(
      reminderSendAt({
        startsAt: karachi('2026-12-03 16:00'),
        sendTime: 'day_before_10',
        timezone: KARACHI,
        now: earlyNow,
      }),
    ).toEqual(karachi('2026-12-02 10:00'));
  });

  it('sends 24 hours before when the business chose that', () => {
    expect(
      reminderSendAt({
        startsAt: karachi('2026-12-03 14:15'),
        sendTime: '24_hours_before',
        timezone: KARACHI,
        now: earlyNow,
      }),
    ).toEqual(karachi('2026-12-02 14:15'));
  });

  it('waits for the morning when 24 hours before falls at night', () => {
    // 21:30 the day before is after sending hours: the next morning, 08:00, instead.
    expect(
      reminderSendAt({
        startsAt: karachi('2026-12-03 21:30'),
        sendTime: '24_hours_before',
        timezone: KARACHI,
        now: earlyNow,
      }),
    ).toEqual(karachi('2026-12-03 08:00'));
    // 07:00 the day before is too early: 08:00 that day.
    expect(
      reminderSendAt({
        startsAt: karachi('2026-12-03 07:00'),
        sendTime: '24_hours_before',
        timezone: KARACHI,
        now: earlyNow,
      }),
    ).toEqual(karachi('2026-12-02 08:00'));
  });

  it('gives no reminder to a booking made after its reminder time', () => {
    const startsAt = karachi('2026-12-03 10:30');
    const input = { startsAt, sendTime: 'day_before_18' as const, timezone: KARACHI };
    expect(reminderSendAt({ ...input, now: karachi('2026-12-02 17:59') })).toEqual(
      karachi('2026-12-02 18:00'),
    );
    expect(reminderSendAt({ ...input, now: karachi('2026-12-02 18:00') })).toBeNull();
    expect(reminderSendAt({ ...input, now: karachi('2026-12-02 19:30') })).toBeNull();
  });

  it('keeps to the local clock across a daylight saving change', () => {
    // Berlin goes from UTC+2 to UTC+1 on Sunday 25 Oct 2026, 03:00.
    const sendAt = reminderSendAt({
      startsAt: new Date('2026-10-26T09:00:00+01:00'),
      sendTime: 'day_before_18',
      timezone: 'Europe/Berlin',
      now: new Date('2026-10-01T00:00:00Z'),
    });
    expect(sendAt).toEqual(new Date('2026-10-25T18:00:00+01:00'));

    const before = reminderSendAt({
      startsAt: new Date('2026-10-25T09:00:00+01:00'),
      sendTime: 'day_before_18',
      timezone: 'Europe/Berlin',
      now: new Date('2026-10-01T00:00:00Z'),
    });
    expect(before).toEqual(new Date('2026-10-24T18:00:00+02:00'));
  });
});

describe('withinSendingHours', () => {
  it('leaves a time between 08:00 and 21:00 as it is', () => {
    expect(withinSendingHours(karachi('2026-12-02 08:00'), KARACHI)).toEqual(
      karachi('2026-12-02 08:00'),
    );
    expect(withinSendingHours(karachi('2026-12-02 20:59'), KARACHI)).toEqual(
      karachi('2026-12-02 20:59'),
    );
  });

  it('moves the evening to the next morning, and the early morning to 08:00', () => {
    expect(withinSendingHours(karachi('2026-12-02 21:00'), KARACHI)).toEqual(
      karachi('2026-12-03 08:00'),
    );
    expect(withinSendingHours(karachi('2026-12-02 23:45'), KARACHI)).toEqual(
      karachi('2026-12-03 08:00'),
    );
    expect(withinSendingHours(karachi('2026-12-03 02:10'), KARACHI)).toEqual(
      karachi('2026-12-03 08:00'),
    );
  });
});

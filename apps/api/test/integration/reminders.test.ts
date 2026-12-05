import { afterAll, describe, expect, it } from 'vitest';
import { appointmentsResponse, type ReminderSendTime } from '@appt/shared';
import { env } from '../../src/env.js';
import { createDb } from '../../src/db/knex.js';
import { confirmHold, createHold } from '../../src/modules/bookings/bookings.service.js';
import { createFeatureService } from '../../src/modules/features/features.service.js';
import { addDays, addMinutes, localTimeToUtc } from '../../src/utils/time.js';
import {
  TEST_TZ,
  deleteTestBusinesses,
  setupMessagingTest,
  silentLog,
  type TestBusiness,
} from './helpers.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const db = createDb(env.DATABASE_URL);
const features = createFeatureService(db, { log: silentLog });

afterAll(async () => {
  await deleteTestBusinesses(db);
  await db.destroy();
});

// Other test files have reminders too. Moving this business's reminders back to
// LONG_AGO and sending "as of" then picks up only these. 12:00 in Karachi, inside
// sending hours.
const LONG_AGO = new Date('2000-01-01T07:00:00Z');

function remindersOf(business: TestBusiness) {
  return db('reminders').where({ businessId: business.businessId }).orderBy('channel', 'desc');
}

async function onlyTheseDue(business: TestBusiness, at = LONG_AGO) {
  await db('reminders').where({ businessId: business.businessId }).update({ sendAt: at });
}

/** A local Karachi clock time on the day before the test business's date. */
function dayBefore(business: TestBusiness, time: string): Date {
  const [hours, minutes] = time.split(':').map(Number);
  return localTimeToUtc(addDays(business.date, -1), (hours ?? 0) * 60 + (minutes ?? 0), TEST_TZ);
}

async function setSendTime(business: TestBusiness, reminderSendTime: ReminderSendTime) {
  await db('businesses').where({ id: business.businessId }).update({ reminderSendTime });
}

describe('scheduling', () => {
  it('sets one reminder per chosen text channel, at 18:00 the day before', async () => {
    const { business, customerBooks } = await setupMessagingTest(db);
    const booking = await customerBooks('10:00', { reminderChannels: ['whatsapp', 'sms'] });

    const reminders = await remindersOf(business);
    expect(reminders.map((r) => r.channel)).toEqual(['whatsapp', 'sms']);
    for (const reminder of reminders) {
      expect(reminder).toMatchObject({ status: 'scheduled', attempts: 0 });
      expect(reminder.sendAt).toEqual(dayBefore(business, '18:00'));
    }
    expect(booking.reminderSendAt).toBe(dayBefore(business, '18:00').toISOString());
  });

  it('follows the business’s send time', async () => {
    const { business, customerBooks } = await setupMessagingTest(db);
    await setSendTime(business, 'day_before_10');
    await customerBooks('10:00');
    await setSendTime(business, '24_hours_before');
    await customerBooks('15:30');

    const sendTimes = (await remindersOf(business)).map((r) => r.sendAt).sort();
    expect(sendTimes).toEqual([dayBefore(business, '10:00'), dayBefore(business, '15:30')]);
  });

  it('tells the customer the reminder time even for a voice call, but schedules no call yet', async () => {
    const { business, customerBooks } = await setupMessagingTest(db);
    await db('businesses')
      .where({ id: business.businessId })
      .update({ reminderChannels: ['whatsapp', 'sms', 'voice'] });
    const booking = await customerBooks('10:00', { reminderChannels: ['voice'] });
    expect(await remindersOf(business)).toHaveLength(0);
    expect(booking.reminderSendAt).toBe(dayBefore(business, '18:00').toISOString());
  });

  it('sets none, and says so, when the customer chose no reminder', async () => {
    const { business, customerBooks } = await setupMessagingTest(db);
    const booking = await customerBooks('10:00', { reminderChannels: [] });
    expect(await remindersOf(business)).toHaveLength(0);
    expect(booking.reminderSendAt).toBeNull();
  });

  it('sets none for a booking made after its reminder time', async () => {
    const { business } = await setupMessagingTest(db);
    const now = dayBefore(business, '19:30');
    const hold = await createHold(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      startsAt: business.at('10:00'),
      now,
    });
    const booking = await confirmHold(db, {
      businessId: business.businessId,
      holdId: hold.holdId,
      customer: { name: 'Ayesha Khan', phone: '03001234567' },
      reminderChannels: ['whatsapp'],
      now,
    });
    expect(booking.reminderSendAt).toBeNull();
    expect(await remindersOf(business)).toHaveLength(0);
  });

  it('sets reminders for a dashboard booking, in the business’s message language', async () => {
    const { business, asOwner } = await setupMessagingTest(db);
    await db('businesses').where({ id: business.businessId }).update({ messageLanguage: 'ur' });
    const res = await asOwner('POST', '/appointments', {
      serviceId: business.serviceId,
      startsAt: business.at('12:00').toISOString(),
      name: 'Bilal Ahmed',
      phone: '03211234567',
      reminderChannels: ['sms'],
    });
    expect(res.statusCode).toBe(201);

    const [reminder] = await remindersOf(business);
    expect(reminder).toMatchObject({ channel: 'sms', status: 'scheduled' });
    const appointment = await db('appointments').where({ id: res.json().id }).first('language');
    expect(appointment!.language).toBe('ur');
  });

  it('moves the reminders with the booking, and resets one already sent', async () => {
    const { business, server, asOwner, customerBooks, appointmentIdOf } =
      await setupMessagingTest(db);
    const booking = await customerBooks('10:00', { reminderChannels: ['whatsapp'] });
    await onlyTheseDue(business);
    await server.reminders.sendDueReminders(LONG_AGO);
    expect((await remindersOf(business))[0]!.status).toBe('sent');

    // Moved to a day later: a new reminder, the evening before the new day.
    const res = await asOwner(
      'POST',
      `/appointments/${await appointmentIdOf(booking.refCode)}/reschedule`,
      { startsAt: addMinutes(business.at('11:00'), 24 * 60).toISOString() },
    );
    expect(res.statusCode).toBe(200);
    const [moved] = await remindersOf(business);
    expect(moved).toMatchObject({ status: 'scheduled', attempts: 0, sentAt: null });
    expect(moved!.sendAt).toEqual(localTimeToUtc(business.date, 18 * 60, TEST_TZ));
  });

  it('cancels the reminders when the owner or the customer cancels', async () => {
    const { business, server, asOwner, customerBooks, appointmentIdOf } =
      await setupMessagingTest(db);
    const first = await customerBooks('10:00');
    const second = await customerBooks('11:00');

    await asOwner('PATCH', `/appointments/${await appointmentIdOf(first.refCode)}`, {
      status: 'cancelled',
    });
    await server.inject({
      method: 'POST',
      url: `/public/bookings/${second.refCode}/cancel?token=${second.manageToken}`,
    });
    const statuses = (await remindersOf(business)).map((r) => r.status);
    expect(statuses).toEqual(['cancelled', 'cancelled']);
  });

  it('shows the reminder status in the dashboard', async () => {
    const { business, server, asOwner, customerBooks } = await setupMessagingTest(db);
    await customerBooks('10:00', { reminderChannels: ['whatsapp'] });
    const before = appointmentsResponse.parse(
      (await asOwner('GET', `/appointments?date=${business.date}`)).json(),
    );
    expect(before.appointments[0]!.reminders).toEqual([
      { channel: 'whatsapp', status: 'scheduled' },
    ]);

    await onlyTheseDue(business);
    await server.reminders.sendDueReminders(LONG_AGO);
    const after = appointmentsResponse.parse(
      (await asOwner('GET', `/appointments?date=${business.date}`)).json(),
    );
    expect(after.appointments[0]!.reminders).toEqual([{ channel: 'whatsapp', status: 'sent' }]);
  });
});

describe('sending', () => {
  it('sends a due reminder once, with the booking in the customer’s language', async () => {
    const { business, server, customerBooks, sent } = await setupMessagingTest(db);
    const booking = await customerBooks('10:00', { reminderChannels: ['sms'], language: 'ur' });
    await onlyTheseDue(business);

    expect(await server.reminders.sendDueReminders(addMinutes(LONG_AGO, -1))).toBe(0);
    expect(await server.reminders.sendDueReminders(LONG_AGO)).toBe(1);
    expect(await server.reminders.sendDueReminders(LONG_AGO)).toBe(0);

    const delivered = sent.filter((m) => m.params[4] === booking.refCode);
    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toMatchObject({
      channel: 'sms',
      kind: 'booking_reminder',
      language: 'ur',
      to: '+923001234567',
    });
    expect(delivered[0]!.body).toContain('یاد دہانی');
    const [reminder] = await remindersOf(business);
    expect(reminder).toMatchObject({ status: 'sent', attempts: 1, lastError: null });
    expect(reminder!.sentAt).toEqual(LONG_AGO);
    expect(reminder!.providerMessageId).toMatch(/^test-/);
  });

  it('sends each reminder once, even with two senders running at the same time', async () => {
    const { business, server, customerBooks, sent } = await setupMessagingTest(db);
    const bookings = await Promise.all(
      ['09:00', '09:30', '10:00', '10:30'].map((time) =>
        customerBooks(time, { reminderChannels: ['whatsapp', 'sms'] }),
      ),
    );
    await onlyTheseDue(business);

    const handled = await Promise.all([
      server.reminders.sendDueReminders(LONG_AGO),
      server.reminders.sendDueReminders(LONG_AGO),
    ]);
    expect(handled[0] + handled[1]).toBe(8);
    for (const booking of bookings) {
      const forBooking = sent.filter((m) => m.params[4] === booking.refCode);
      expect(forBooking.map((m) => m.channel).sort()).toEqual(['sms', 'whatsapp']);
    }
  });

  it('skips a channel the business has switched off since', async () => {
    const { business, server, customerBooks, sent } = await setupMessagingTest(db);
    await customerBooks('10:00', { reminderChannels: ['whatsapp', 'sms'] });
    await features.setFeature({
      businessId: business.businessId,
      featureKey: 'reminders.sms',
      enabled: false,
      changedBy: { via: 'test' },
    });
    await onlyTheseDue(business);

    await server.reminders.sendDueReminders(LONG_AGO);
    const [whatsapp, sms] = await remindersOf(business);
    expect(whatsapp!.status).toBe('sent');
    expect(sms).toMatchObject({
      status: 'skipped',
      lastError: 'The business has switched this channel off',
    });
    expect(sent.filter((m) => m.channel === 'sms' && m.to === '+923001234567')).toHaveLength(0);
  });

  it('waits for the morning instead of sending at night', async () => {
    const { business, server, customerBooks } = await setupMessagingTest(db);
    await customerBooks('10:00');
    // 23:00 in Karachi.
    const night = new Date('2000-01-01T18:00:00Z');
    await onlyTheseDue(business, night);

    await server.reminders.sendDueReminders(night);
    const [reminder] = await remindersOf(business);
    expect(reminder).toMatchObject({ status: 'scheduled', attempts: 0 });
    // 08:00 the next morning in Karachi.
    expect(reminder!.sendAt).toEqual(new Date('2000-01-02T03:00:00Z'));
  });

  it('does not remind about an appointment that has already started', async () => {
    const { business, server, customerBooks, appointmentIdOf, sent } = await setupMessagingTest(db);
    const booking = await customerBooks('10:00');
    await onlyTheseDue(business);
    await moveAppointmentTo(await appointmentIdOf(booking.refCode), addMinutes(LONG_AGO, -10));

    await server.reminders.sendDueReminders(LONG_AGO);
    const [reminder] = await remindersOf(business);
    expect(reminder).toMatchObject({
      status: 'skipped',
      lastError: 'The appointment had already started',
    });
    expect(sent.filter((m) => m.params[4] === booking.refCode)).toHaveLength(0);
  });

  it('cancels a reminder whose appointment is no longer confirmed', async () => {
    const { business, server, customerBooks, appointmentIdOf } = await setupMessagingTest(db);
    const booking = await customerBooks('10:00');
    await onlyTheseDue(business);
    await db('appointments')
      .where({ id: await appointmentIdOf(booking.refCode) })
      .update({ status: 'no_show' });

    await server.reminders.sendDueReminders(LONG_AGO);
    expect((await remindersOf(business))[0]!.status).toBe('cancelled');
  });

  it('retries a failed reminder a minute later, then counts it as sent', async () => {
    const { business, server, customerBooks, failNext } = await setupMessagingTest(db);
    await customerBooks('10:00');
    await onlyTheseDue(business);

    failNext.count = 1;
    await server.reminders.sendDueReminders(LONG_AGO);
    const [afterFailure] = await remindersOf(business);
    expect(afterFailure).toMatchObject({
      status: 'scheduled',
      attempts: 1,
      lastError: 'provider unavailable',
    });
    expect(afterFailure!.sendAt).toEqual(addMinutes(LONG_AGO, 1));

    await server.reminders.sendDueReminders(addMinutes(LONG_AGO, 1));
    expect((await remindersOf(business))[0]).toMatchObject({ status: 'sent', attempts: 2 });
  });

  it('gives up after three failed attempts', async () => {
    const { business, server, customerBooks, failNext } = await setupMessagingTest(db);
    await customerBooks('10:00');
    await onlyTheseDue(business);

    failNext.count = 3;
    for (const minutes of [0, 1, 6, 60]) {
      await server.reminders.sendDueReminders(addMinutes(LONG_AGO, minutes));
    }
    expect((await remindersOf(business))[0]).toMatchObject({ status: 'failed', attempts: 3 });
    expect(failNext.count).toBe(0);
  });

  it('gives up when the next try would come after the appointment starts', async () => {
    const { business, server, customerBooks, appointmentIdOf, failNext } =
      await setupMessagingTest(db);
    const booking = await customerBooks('10:00');
    await onlyTheseDue(business);
    await moveAppointmentTo(await appointmentIdOf(booking.refCode), addMinutes(LONG_AGO, 3));

    failNext.count = 2;
    await server.reminders.sendDueReminders(LONG_AGO);
    expect((await remindersOf(business))[0]).toMatchObject({ status: 'scheduled', attempts: 1 });
    // The 2nd failure would retry 5 minutes later, after the appointment's start.
    await server.reminders.sendDueReminders(addMinutes(LONG_AGO, 1));
    expect((await remindersOf(business))[0]).toMatchObject({ status: 'failed', attempts: 2 });
  });
});

/** Puts an appointment at another time directly, bypassing the slot rules. */
async function moveAppointmentTo(appointmentId: string, startsAt: Date) {
  await db('appointments')
    .where({ id: appointmentId })
    .update({
      during: db.raw("tstzrange(?, ?, '[)')", [
        startsAt,
        addMinutes(startsAt, 30),
      ]) as unknown as string,
    });
}

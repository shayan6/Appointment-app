import { afterAll, describe, expect, it } from 'vitest';
import {
  bookingPageResponse,
  dayReminder,
  meResponse,
  reminderPreview,
  reminderSettings,
  remindersResponse,
} from '@appt/shared';
import { env } from '../../src/env.js';
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db/knex.js';
import { createFeatureService } from '../../src/modules/features/features.service.js';
import { findBusinessById } from '../../src/modules/businesses/businesses.repository.js';
import { updateReminderSettings } from '../../src/modules/reminders/reminder-settings.service.js';
import { addDays, addMinutes, localDateOf, localTimeToUtc } from '../../src/utils/time.js';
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
const viaTest = { via: 'test' };

afterAll(async () => {
  await deleteTestBusinesses(db);
  await db.destroy();
});

function remindersOf(business: TestBusiness) {
  return db('reminders').where({ businessId: business.businessId }).orderBy('channel', 'desc');
}

async function platformOff(business: TestBusiness, featureKey: string) {
  await features.setFeature({
    businessId: business.businessId,
    featureKey,
    enabled: false,
    changedBy: viaTest,
  });
}

const defaults = { sendTime: 'day_before_18', messageLanguage: 'en' } as const;

describe('access', () => {
  it('needs a login for every reminder route', async () => {
    const server = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });
    const id = '00000000-0000-4000-8000-000000000000';
    for (const [method, url] of [
      ['GET', '/reminder-settings'],
      ['PUT', '/reminder-settings'],
      ['GET', '/reminder-settings/preview?channel=sms'],
      ['GET', '/reminders'],
      ['POST', `/reminders/${id}/retry`],
    ] as const) {
      expect((await server.inject({ method, url })).statusCode).toBe(401);
    }
  });
});

describe('reminder settings', () => {
  it('starts with WhatsApp and SMS on, voice off, at 18:00 the day before, in English', async () => {
    const { asOwner } = await setupMessagingTest(db);
    const settings = reminderSettings.parse((await asOwner('GET', '/reminder-settings')).json());
    expect(settings).toEqual({
      channels: [
        { channel: 'whatsapp', isOn: true },
        { channel: 'sms', isOn: true },
        { channel: 'voice', isOn: false },
      ],
      sendTime: 'day_before_18',
      messageLanguage: 'en',
    });
  });

  it('saves the owner’s choices', async () => {
    const { asOwner } = await setupMessagingTest(db);
    const res = await asOwner('PUT', '/reminder-settings', {
      channels: ['sms', 'voice', 'sms'],
      sendTime: '24_hours_before',
      messageLanguage: 'ur',
    });
    expect(res.statusCode).toBe(200);
    const saved = reminderSettings.parse((await asOwner('GET', '/reminder-settings')).json());
    expect(saved).toEqual({
      channels: [
        { channel: 'whatsapp', isOn: false },
        { channel: 'sms', isOn: true },
        { channel: 'voice', isOn: true },
      ],
      sendTime: '24_hours_before',
      messageLanguage: 'ur',
    });
  });

  it('hides a channel the platform switched off, and refuses to switch it on', async () => {
    const { business, asOwner } = await setupMessagingTest(db);
    await platformOff(business, 'reminders.voice');

    const settings = reminderSettings.parse((await asOwner('GET', '/reminder-settings')).json());
    expect(settings.channels.map((c) => c.channel)).toEqual(['whatsapp', 'sms']);
    const res = await asOwner('PUT', '/reminder-settings', { channels: ['voice'], ...defaults });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('FEATURE_DISABLED');
  });

  it('refuses unknown send times and languages', async () => {
    const { asOwner } = await setupMessagingTest(db);
    for (const body of [
      { channels: [], sendTime: 'day_before_20', messageLanguage: 'en' },
      { channels: [], sendTime: 'day_before_18', messageLanguage: 'fr' },
      { channels: ['email'], ...defaults },
    ]) {
      expect((await asOwner('PUT', '/reminder-settings', body)).statusCode).toBe(400);
    }
  });
});

describe('a channel the owner switched off', () => {
  it('is no longer offered on the booking page, the dashboard or at confirm', async () => {
    const { business, server, asOwner } = await setupMessagingTest(db);
    await asOwner('PUT', '/reminder-settings', { channels: ['whatsapp'], ...defaults });

    const page = bookingPageResponse.parse(
      (await server.inject({ url: `/public/b/${business.slug}` })).json(),
    );
    expect(page.features).toContain('reminders.whatsapp');
    expect(page.features).not.toContain('reminders.sms');
    expect(page.features).not.toContain('reminders.voice');
    const me = meResponse.parse((await asOwner('GET', '/auth/me')).json());
    expect(me.features).not.toContain('reminders.sms');

    const hold = await server.inject({
      method: 'POST',
      url: `/public/b/${business.slug}/holds`,
      payload: { serviceId: business.serviceId, startsAt: business.at('10:00').toISOString() },
    });
    const confirm = await server.inject({
      method: 'POST',
      url: `/public/b/${business.slug}/holds/${hold.json().holdId}/confirm`,
      payload: { name: 'Ayesha', phone: '03001234567', reminderChannels: ['sms'] },
    });
    expect(confirm.statusCode).toBe(403);
    const manual = await asOwner('POST', '/appointments', {
      serviceId: business.serviceId,
      startsAt: business.at('12:00').toISOString(),
      name: 'Bilal',
      phone: '03211234567',
      reminderChannels: ['sms'],
    });
    expect(manual.statusCode).toBe(403);
  });

  it('carries no messages or reminders, even for bookings made before', async () => {
    const { business, server, asOwner, customerBooks, appointmentIdOf } =
      await setupMessagingTest(db);
    const cancelled = await customerBooks('10:00', { reminderChannels: ['whatsapp', 'sms'] });
    const kept = await customerBooks('11:00', { reminderChannels: ['whatsapp'] });
    await asOwner('PUT', '/reminder-settings', { channels: ['sms'], ...defaults });

    // The change notice goes by SMS instead of WhatsApp.
    await asOwner('PATCH', `/appointments/${await appointmentIdOf(cancelled.refCode)}`, {
      status: 'cancelled',
    });
    const notice = await db('messages')
      .where({ businessId: business.businessId, kind: 'booking_cancelled' })
      .first();
    expect(notice!.channel).toBe('sms');

    // The WhatsApp reminder set before the switch is skipped when it comes due.
    const keptId = await appointmentIdOf(kept.refCode);
    await db('reminders').where({ appointmentId: keptId }).update({ sendAt: LONG_AGO });
    await server.reminders.sendDueReminders(LONG_AGO);
    const [reminder] = await db('reminders').where({ appointmentId: keptId });
    expect(reminder).toMatchObject({
      channel: 'whatsapp',
      status: 'skipped',
      lastError: 'The business has switched this channel off',
    });
  });
});

// 12:00 in Karachi, inside sending hours; far from any other test's reminders.
const LONG_AGO = new Date('2000-01-01T07:00:00Z');

describe('changing the send time', () => {
  it('moves the reminders still waiting, and leaves sent and retrying ones alone', async () => {
    const { business, asOwner, customerBooks } = await setupMessagingTest(db);
    await customerBooks('10:00', { reminderChannels: ['whatsapp'] });
    await customerBooks('11:00', { reminderChannels: ['whatsapp'] });
    await customerBooks('12:00', { reminderChannels: ['whatsapp'] });
    const [waiting, sent, retrying] = await db('reminders')
      .where({ businessId: business.businessId })
      .orderBy('sendAt')
      .orderBy('createdAt');
    await db('reminders').where({ id: sent!.id }).update({ status: 'sent' });
    await db('reminders').where({ id: retrying!.id }).update({ attempts: 1 });

    await asOwner('PUT', '/reminder-settings', {
      channels: ['whatsapp', 'sms'],
      sendTime: 'day_before_10',
      messageLanguage: 'en',
    });

    const tenTheDayBefore = localTimeToUtc(addDays(business.date, -1), 10 * 60, TEST_TZ);
    const after = await db('reminders').whereIn('id', [waiting!.id, sent!.id, retrying!.id]);
    const byId = new Map(after.map((r) => [r.id, r]));
    expect(byId.get(waiting!.id)!.sendAt).toEqual(tenTheDayBefore);
    expect(byId.get(sent!.id)!.sendAt).toEqual(sent!.sendAt);
    expect(byId.get(retrying!.id)!.sendAt).toEqual(retrying!.sendAt);
  });

  it('sends one whose new time has passed at the next sending moment, or skips it if too late', async () => {
    const { business, customerBooks, appointmentIdOf } = await setupMessagingTest(db);
    const soon = await customerBooks('10:00', { reminderChannels: ['whatsapp'] });
    const later = await customerBooks('15:00', { reminderChannels: ['whatsapp'] });
    // Now: 07:30 on the appointments' day. The new setting's time (10:00 the day before) has passed.
    const now = localTimeToUtc(business.date, 7 * 60 + 30, TEST_TZ);
    // The 10:00 appointment moves to 07:45, before sending hours start at 08:00.
    const early = localTimeToUtc(business.date, 7 * 60 + 45, TEST_TZ);
    await db('appointments')
      .where({ id: await appointmentIdOf(soon.refCode) })
      .update({
        during: db.raw("tstzrange(?, ?, '[)')", [
          early,
          addMinutes(early, 30),
        ]) as unknown as string,
      });

    const row = await findBusinessById(db, business.businessId);
    await updateReminderSettings(
      db,
      features,
      row!,
      { channels: ['whatsapp'], sendTime: 'day_before_10', messageLanguage: 'en' },
      now,
    );

    const reminders = await db('reminders')
      .join('appointments', 'appointments.id', 'reminders.appointmentId')
      .where('reminders.businessId', business.businessId)
      .select('reminders.*', 'appointments.refCode');
    const forSoon = reminders.find((r) => r.refCode === soon.refCode);
    const forLater = reminders.find((r) => r.refCode === later.refCode);
    expect(forSoon).toMatchObject({
      status: 'skipped',
      lastError: 'Too late for the new reminder time',
    });
    expect(forLater).toMatchObject({ status: 'scheduled' });
    expect(forLater!.sendAt).toEqual(localTimeToUtc(business.date, 8 * 60, TEST_TZ));
  });
});

describe('preview', () => {
  it('shows the reminder with the business, its first service and an example booking', async () => {
    const { business, asOwner } = await setupMessagingTest(db);
    const res = await asOwner('GET', '/reminder-settings/preview?channel=whatsapp');
    const preview = reminderPreview.parse(res.json());
    expect(preview).toMatchObject({ channel: 'whatsapp', language: 'en' });
    expect(preview.text).toContain(`Test ${business.slug}`);
    expect(preview.text).toContain('Consultation');
    expect(preview.text).toContain('K7P-4QX');
    expect(preview.text).toMatch(/10:00\s?am/);
  });

  it('uses the business’s message language unless one is asked for', async () => {
    const { asOwner } = await setupMessagingTest(db);
    await asOwner('PUT', '/reminder-settings', {
      channels: ['whatsapp', 'sms'],
      sendTime: 'day_before_18',
      messageLanguage: 'ur',
    });
    const urdu = reminderPreview.parse(
      (await asOwner('GET', '/reminder-settings/preview?channel=sms')).json(),
    );
    expect(urdu.language).toBe('ur');
    expect(urdu.text).toContain('یاد دہانی');
    const english = reminderPreview.parse(
      (await asOwner('GET', '/reminder-settings/preview?channel=sms&language=en')).json(),
    );
    expect(english.text).toContain('a reminder of your booking');
  });

  it('previews a channel the owner hasn’t switched on yet, but not one the platform has off', async () => {
    const { business, asOwner } = await setupMessagingTest(db);
    expect((await asOwner('GET', '/reminder-settings/preview?channel=voice')).statusCode).toBe(200);
    await platformOff(business, 'reminders.voice');
    expect((await asOwner('GET', '/reminder-settings/preview?channel=voice')).statusCode).toBe(403);
  });
});

describe('a day’s reminders', () => {
  it('lists the day’s reminders with their appointments, in time order', async () => {
    const { business, asOwner, customerBooks } = await setupMessagingTest(db);
    const later = await customerBooks('15:00', { reminderChannels: ['sms'] });
    const earlier = await customerBooks('09:30', { reminderChannels: ['whatsapp', 'sms'] });

    const res = await asOwner('GET', `/reminders?date=${business.date}`);
    const day = remindersResponse.parse(res.json());
    expect(day).toMatchObject({ date: business.date, timezone: TEST_TZ });
    expect(day.reminders.map((r) => [r.appointment.refCode, r.channel])).toEqual([
      [earlier.refCode, 'whatsapp'],
      [earlier.refCode, 'sms'],
      [later.refCode, 'sms'],
    ]);
    expect(day.reminders[0]).toMatchObject({
      status: 'scheduled',
      attempts: 0,
      sentAt: null,
      lastError: null,
      appointment: {
        startsAt: business.at('09:30').toISOString(),
        status: 'confirmed',
        serviceName: 'Consultation',
        customerName: 'Ayesha Khan',
        customerPhone: '+923001234567',
      },
    });
  });

  it('shows tomorrow’s by default, and only this business’s', async () => {
    const { asOwner } = await setupMessagingTest(db);
    const other = await setupMessagingTest(db);
    await other.customerBooks('10:00');

    const day = remindersResponse.parse((await asOwner('GET', '/reminders')).json());
    expect(day.date).toBe(addDays(localDateOf(new Date(), TEST_TZ), 1));
    const otherDay = remindersResponse.parse(
      (await asOwner('GET', `/reminders?date=${other.business.date}`)).json(),
    );
    expect(otherDay.reminders).toEqual([]);
  });
});

describe('retrying a reminder', () => {
  async function failedReminder() {
    const setup = await setupMessagingTest(db);
    await setup.customerBooks('10:00', { reminderChannels: ['whatsapp'] });
    const [reminder] = await remindersOf(setup.business);
    await db('reminders')
      .where({ id: reminder!.id })
      .update({ status: 'failed', attempts: 3, lastError: 'provider unavailable' });
    return { ...setup, reminderId: reminder!.id };
  }

  it('sets a failed reminder to go out again with the next run', async () => {
    const { asOwner, reminderId } = await failedReminder();
    const before = new Date();
    const res = await asOwner('POST', `/reminders/${reminderId}/retry`);
    expect(res.statusCode).toBe(200);
    const retried = dayReminder.parse(res.json());
    expect(retried).toMatchObject({ id: reminderId, status: 'scheduled', attempts: 0 });
    expect(retried.lastError).toBeNull();
    // Now, or 08:00 tomorrow morning if it's night in Karachi.
    expect(new Date(retried.sendAt).getTime()).toBeGreaterThanOrEqual(before.getTime() - 1000);
    expect(new Date(retried.sendAt).getTime()).toBeLessThan(before.getTime() + 12 * 3_600_000);
  });

  it('only retries failed reminders', async () => {
    const { business, asOwner, customerBooks } = await setupMessagingTest(db);
    await customerBooks('10:00', { reminderChannels: ['whatsapp'] });
    const [reminder] = await remindersOf(business);
    const res = await asOwner('POST', `/reminders/${reminder!.id}/retry`);
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('INVALID_STATUS_CHANGE');
  });

  it('won’t retry for a cancelled appointment or a channel no longer offered', async () => {
    const cancelled = await failedReminder();
    await db('appointments')
      .where({ businessId: cancelled.business.businessId })
      .update({ status: 'cancelled' });
    expect(
      (await cancelled.asOwner('POST', `/reminders/${cancelled.reminderId}/retry`)).statusCode,
    ).toBe(409);

    const switchedOff = await failedReminder();
    await switchedOff.asOwner('PUT', '/reminder-settings', { channels: ['sms'], ...defaults });
    const res = await switchedOff.asOwner('POST', `/reminders/${switchedOff.reminderId}/retry`);
    expect(res.statusCode).toBe(403);
  });

  it('can’t touch another business’s reminder', async () => {
    const { reminderId } = await failedReminder();
    const other = await setupMessagingTest(db);
    expect((await other.asOwner('POST', `/reminders/${reminderId}/retry`)).statusCode).toBe(404);
    const [reminder] = await db('reminders').where({ id: reminderId });
    expect(reminder!.status).toBe('failed');
  });
});

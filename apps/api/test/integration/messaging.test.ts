import { afterAll, describe, expect, it } from 'vitest';
import { confirmResponse, holdResponse, type CustomerLanguage } from '@appt/shared';
import { env } from '../../src/env.js';
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db/knex.js';
import type { ReminderChannel } from '../../src/db/tables.js';
import {
  createFeatureService,
  type FeatureService,
} from '../../src/modules/features/features.service.js';
import { createMessagingService } from '../../src/modules/messaging/messaging.service.js';
import { addMinutes } from '../../src/utils/time.js';
import {
  createRecordingAdapters,
  createTestBusiness,
  createTestOwner,
  deleteTestBusinesses,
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

type Method = 'GET' | 'POST' | 'PATCH';

/** A test business with its owner logged in, on an app whose messages are recorded. */
async function setup() {
  const business = await createTestBusiness(db);
  const owner = await createTestOwner(db, business);
  const recording = createRecordingAdapters();
  const server = await buildApp({
    db,
    corsOrigins: [],
    logLevel: 'silent',
    messageAdapters: recording.adapters,
    bookingAppUrl: 'https://book.test/',
  });
  const login = await server.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { email: owner.email, password: owner.password },
  });
  const cookie = String(login.headers['set-cookie']).split(';')[0] ?? '';
  function asOwner(method: Method, url: string, payload?: object) {
    return server.inject({ method, url, payload, headers: { cookie } });
  }

  /** Books through the booking app, as a customer does. */
  async function customerBooks(
    time: string,
    options: { reminderChannels?: ReminderChannel[]; language?: CustomerLanguage } = {},
  ) {
    const hold = await server.inject({
      method: 'POST',
      url: `/public/b/${business.slug}/holds`,
      payload: { serviceId: business.serviceId, startsAt: business.at(time).toISOString() },
    });
    const { holdId } = holdResponse.parse(hold.json());
    const confirm = await server.inject({
      method: 'POST',
      url: `/public/b/${business.slug}/holds/${holdId}/confirm`,
      payload: {
        name: 'Ayesha Khan',
        phone: '0300 1234567',
        reminderChannels: options.reminderChannels ?? ['whatsapp'],
        ...(options.language ? { language: options.language } : {}),
      },
    });
    expect(confirm.statusCode).toBe(200);
    return confirmResponse.parse(confirm.json());
  }

  async function appointmentIdOf(refCode: string): Promise<string> {
    const row = await db('appointments').where({ refCode }).first('id');
    return row!.id;
  }

  return { business, server, asOwner, customerBooks, appointmentIdOf, ...recording };
}

/** This business's messages, oldest first. Other test files' messages are left alone. */
function messagesOf(business: TestBusiness) {
  return db('messages').where({ businessId: business.businessId }).orderBy('createdAt');
}

describe('confirmations', () => {
  it('queues a confirmation with the manage link, and sends it by WhatsApp', async () => {
    const { business, server, customerBooks, sent } = await setup();
    const booking = await customerBooks('10:00');

    const [queued] = await messagesOf(business);
    expect(queued).toMatchObject({
      kind: 'booking_confirmed',
      channel: 'whatsapp',
      toPhone: '+923001234567',
      language: 'en',
      status: 'pending',
    });
    const link = `https://book.test/m/${booking.refCode}?t=${booking.manageToken}`;
    expect(queued!.body).toContain(booking.refCode);
    expect(queued!.body).toContain(link);
    expect(queued!.params).toEqual([
      `Test ${business.slug}`,
      'Consultation',
      expect.any(String),
      expect.any(String),
      booking.refCode,
      link,
    ]);

    await server.messaging.sendDueMessages();
    const [message] = await messagesOf(business);
    expect(message).toMatchObject({ status: 'sent', attempts: 1, lastError: null });
    expect(message!.sentAt).toBeInstanceOf(Date);
    const delivered = sent.find((m) => m.body.includes(booking.refCode));
    expect(delivered).toMatchObject({ channel: 'whatsapp', to: '+923001234567' });
    expect(message!.providerMessageId).toBe(`test-${sent.indexOf(delivered!) + 1}`);
  });

  it('writes the message in the language the customer booked in', async () => {
    const { business, customerBooks } = await setup();
    await customerBooks('10:00', { language: 'ur' });

    const [message] = await messagesOf(business);
    expect(message!.language).toBe('ur');
    expect(message!.body).toContain('کنفرم');
  });

  it('uses SMS when the customer chose only SMS, and sends one message when they chose both', async () => {
    const { business, customerBooks } = await setup();
    await customerBooks('10:00', { reminderChannels: ['sms'] });
    await customerBooks('11:00', { reminderChannels: ['whatsapp', 'sms'] });

    const messages = await messagesOf(business);
    expect(messages.map((m) => m.channel)).toEqual(['sms', 'whatsapp']);
  });

  it('sends nothing to a customer who chose no text messages', async () => {
    const { business, customerBooks } = await setup();
    await customerBooks('10:00', { reminderChannels: [] });
    await customerBooks('11:00', { reminderChannels: ['voice'] });

    expect(await messagesOf(business)).toHaveLength(0);
  });

  it('gives a booking made in the dashboard a working manage link', async () => {
    const { business, server, asOwner } = await setup();
    const res = await asOwner('POST', '/appointments', {
      serviceId: business.serviceId,
      startsAt: business.at('12:00').toISOString(),
      name: 'Bilal Ahmed',
      phone: '03211234567',
      reminderChannels: ['sms'],
      language: 'ur',
    });
    expect(res.statusCode).toBe(201);

    const [message] = await messagesOf(business);
    expect(message).toMatchObject({
      kind: 'booking_confirmed',
      channel: 'sms',
      language: 'ur',
      toPhone: '+923211234567',
    });
    const link = /https:\/\/book\.test\/m\/([^?]+)\?t=(\S+)/.exec(message!.body);
    expect(link).not.toBeNull();
    const page = await server.inject({
      url: `/public/bookings/${link![1]}?token=${link![2]}`,
    });
    expect(page.statusCode).toBe(200);
  });
});

describe('change notices', () => {
  it('tells the customer when the owner cancels', async () => {
    const { business, asOwner, customerBooks, appointmentIdOf } = await setup();
    const booking = await customerBooks('10:00');
    const id = await appointmentIdOf(booking.refCode);

    const res = await asOwner('PATCH', `/appointments/${id}`, {
      status: 'cancelled',
      reason: 'Closed for a family event',
    });
    expect(res.statusCode).toBe(200);

    const messages = await messagesOf(business);
    expect(messages.map((m) => m.kind)).toEqual(['booking_confirmed', 'booking_cancelled']);
    expect(messages[1]!.body).toContain(booking.refCode);
    // No manage link in later messages: only the confirmation can carry the secret.
    expect(messages[1]!.body).not.toContain('?t=');
  });

  it('tells the customer the new time when the owner moves the booking', async () => {
    const { business, asOwner, customerBooks, appointmentIdOf } = await setup();
    const booking = await customerBooks('10:00');
    const id = await appointmentIdOf(booking.refCode);

    const res = await asOwner('POST', `/appointments/${id}/reschedule`, {
      startsAt: business.at('14:30').toISOString(),
    });
    expect(res.statusCode).toBe(200);

    const [, moved] = await messagesOf(business);
    expect(moved).toMatchObject({ kind: 'booking_moved', channel: 'whatsapp' });
    expect(moved!.body).toMatch(/2:30/);
  });

  it('confirms the customer’s own cancel and move from the manage link', async () => {
    const { business, server, customerBooks } = await setup();
    const first = await customerBooks('10:00');
    const second = await customerBooks('11:00');

    const moved = await server.inject({
      method: 'POST',
      url: `/public/bookings/${first.refCode}/reschedule?token=${first.manageToken}`,
      payload: { startsAt: business.at('15:00').toISOString() },
    });
    expect(moved.statusCode).toBe(200);
    const cancelled = await server.inject({
      method: 'POST',
      url: `/public/bookings/${second.refCode}/cancel?token=${second.manageToken}`,
    });
    expect(cancelled.statusCode).toBe(200);

    const kinds = (await messagesOf(business)).map((m) => m.kind);
    expect(kinds).toEqual([
      'booking_confirmed',
      'booking_confirmed',
      'booking_moved',
      'booking_cancelled',
    ]);
  });

  it('switches to SMS when the business has turned WhatsApp off since the booking', async () => {
    const { business, asOwner, customerBooks, appointmentIdOf } = await setup();
    const booking = await customerBooks('10:00', { reminderChannels: ['whatsapp', 'sms'] });
    await features.setFeature({
      businessId: business.businessId,
      featureKey: 'reminders.whatsapp',
      enabled: false,
      changedBy: { via: 'test' },
    });

    await asOwner('PATCH', `/appointments/${await appointmentIdOf(booking.refCode)}`, {
      status: 'cancelled',
    });
    const [, notice] = await messagesOf(business);
    expect(notice).toMatchObject({ kind: 'booking_cancelled', channel: 'sms' });
  });
});

describe('sending', () => {
  // Other test files queue messages too. Moving this business's messages back to
  // LONG_AGO and sending "as of" then picks up only these, whatever else is due.
  const LONG_AGO = new Date('2000-01-01T00:00:00Z');

  async function onlyTheseDue(business: TestBusiness) {
    await db('messages')
      .where({ businessId: business.businessId })
      .update({ nextAttemptAt: LONG_AGO });
  }

  it('retries a failed send after a minute, then counts it as sent', async () => {
    const { business, server, customerBooks, failNext } = await setup();
    await customerBooks('10:00');
    await onlyTheseDue(business);

    failNext.count = 1;
    await server.messaging.sendDueMessages(LONG_AGO);
    const [afterFailure] = await messagesOf(business);
    expect(afterFailure).toMatchObject({
      status: 'pending',
      attempts: 1,
      lastError: 'provider unavailable',
    });
    expect(afterFailure!.nextAttemptAt).toEqual(addMinutes(LONG_AGO, 1));

    // Not due again before the minute is up.
    expect(await server.messaging.sendDueMessages(addMinutes(LONG_AGO, 0.5))).toBe(0);
    await server.messaging.sendDueMessages(addMinutes(LONG_AGO, 1));
    const [afterRetry] = await messagesOf(business);
    expect(afterRetry).toMatchObject({ status: 'sent', attempts: 2, lastError: null });
  });

  it('gives up after three failed attempts', async () => {
    const { business, server, customerBooks, failNext } = await setup();
    await customerBooks('10:00');
    await onlyTheseDue(business);

    failNext.count = 3;
    for (const minutes of [0, 1, 6, 60]) {
      await server.messaging.sendDueMessages(addMinutes(LONG_AGO, minutes));
    }
    const [message] = await messagesOf(business);
    expect(message).toMatchObject({ status: 'failed', attempts: 3 });
    expect(failNext.count).toBe(0);
  });

  it('sends each message once, even with two senders running at the same time', async () => {
    const { business, server, customerBooks, sent } = await setup();
    const bookings = await Promise.all(
      ['09:00', '09:30', '10:00', '10:30', '11:00'].map((time) => customerBooks(time)),
    );
    await onlyTheseDue(business);

    const handled = await Promise.all([
      server.messaging.sendDueMessages(LONG_AGO),
      server.messaging.sendDueMessages(LONG_AGO),
    ]);

    expect(handled[0] + handled[1]).toBe(5);
    for (const booking of bookings) {
      expect(sent.filter((m) => m.body.includes(booking.refCode))).toHaveLength(1);
    }
    const statuses = (await messagesOf(business)).map((m) => m.status);
    expect(statuses).toEqual(['sent', 'sent', 'sent', 'sent', 'sent']);
  });

  it('never fails a booking when a message can’t be queued', async () => {
    const business = await createTestBusiness(db);
    const brokenFeatures = {
      getEnabledFeatures: async () => {
        throw new Error('database unavailable');
      },
    } as unknown as FeatureService;
    const messaging = createMessagingService({
      db,
      features: brokenFeatures,
      adapters: createRecordingAdapters().adapters,
      bookingAppUrl: 'https://book.test',
      log: silentLog,
    });

    await expect(
      messaging.queueConfirmation({
        businessId: business.businessId,
        appointmentId: '00000000-0000-4000-8000-000000000000',
        manageToken: 'secret',
      }),
    ).resolves.toBeUndefined();
    expect(await messagesOf(business)).toHaveLength(0);
  });
});

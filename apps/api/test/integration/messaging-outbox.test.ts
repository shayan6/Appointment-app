import { afterAll, describe, expect, it, vi } from 'vitest';
import { env } from '../../src/env.js';
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db/knex.js';
import { createFeatureService } from '../../src/modules/features/features.service.js';
import type { MessageAdapter } from '../../src/modules/messaging/messaging.adapters.js';
import { createMessagingService } from '../../src/modules/messaging/messaging.service.js';
import { addMinutes } from '../../src/utils/time.js';
import {
  createRecordingAdapters,
  createTestBusiness,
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

// Other test files queue messages too. Moving this business's messages back to
// LONG_AGO and sending "as of" then picks up only these, whatever else is due.
const LONG_AGO = new Date('2000-01-01T00:00:00Z');

function messagesOf(business: TestBusiness) {
  return db('messages').where({ businessId: business.businessId }).orderBy('createdAt');
}

async function onlyTheseDue(business: TestBusiness, at = LONG_AGO) {
  await db('messages').where({ businessId: business.businessId }).update({ nextAttemptAt: at });
}

describe('the sender', () => {
  it('sends at most the given number at a time, oldest due first', async () => {
    const { business, server, customerBooks, sent } = await setupMessagingTest(db);
    const first = await customerBooks('09:00');
    const second = await customerBooks('09:30');
    const third = await customerBooks('10:00');
    const ids = await db('messages')
      .where({ businessId: business.businessId })
      .orderBy('createdAt')
      .pluck('id');
    // Due in the order third, first, second.
    await db('messages').where({ id: ids[2] }).update({ nextAttemptAt: LONG_AGO });
    await db('messages')
      .where({ id: ids[0] })
      .update({ nextAttemptAt: addMinutes(LONG_AGO, 1) });
    await db('messages')
      .where({ id: ids[1] })
      .update({ nextAttemptAt: addMinutes(LONG_AGO, 2) });

    expect(await server.messaging.sendDueMessages(addMinutes(LONG_AGO, 5), 2)).toBe(2);
    const refsSent = sent.map((m) => m.params[4]);
    expect(refsSent).toEqual([third.refCode, first.refCode]);

    expect(await server.messaging.sendDueMessages(addMinutes(LONG_AGO, 5), 2)).toBe(1);
    expect(sent.map((m) => m.params[4])).toContain(second.refCode);
  });

  it('leaves messages that aren’t due yet', async () => {
    const { business, server, customerBooks } = await setupMessagingTest(db);
    await customerBooks('09:00');
    await onlyTheseDue(business, addMinutes(LONG_AGO, 10));

    expect(await server.messaging.sendDueMessages(addMinutes(LONG_AGO, 9))).toBe(0);
    const [message] = await messagesOf(business);
    expect(message).toMatchObject({ status: 'pending', attempts: 0 });
  });

  it('hands each message to the adapter of its own channel', async () => {
    const { business, server, customerBooks, sent } = await setupMessagingTest(db);
    const bySms = await customerBooks('09:00', { reminderChannels: ['sms'] });
    const byWhatsApp = await customerBooks('09:30', { reminderChannels: ['whatsapp'] });
    await onlyTheseDue(business);

    await server.messaging.sendDueMessages(LONG_AGO);
    expect(sent.find((m) => m.params[4] === bySms.refCode)?.channel).toBe('sms');
    expect(sent.find((m) => m.params[4] === byWhatsApp.refCode)?.channel).toBe('whatsapp');
  });

  it('keeps a long provider error short', async () => {
    const { business, customerBooks } = await setupMessagingTest(db);
    await customerBooks('09:00');
    await onlyTheseDue(business);
    const failing: MessageAdapter = {
      send: async () => {
        throw new Error('x'.repeat(2000));
      },
    };
    const messaging = createMessagingService({
      db,
      features,
      adapters: { whatsapp: failing, sms: failing },
      bookingAppUrl: 'https://book.test',
      log: silentLog,
    });

    await messaging.sendDueMessages(LONG_AGO);
    const [message] = await messagesOf(business);
    expect(message).toMatchObject({ status: 'pending', attempts: 1 });
    expect(message!.lastError).toHaveLength(500);
  });
});

describe('app wiring', () => {
  it('logs messages through the fake adapters when none are given', async () => {
    const { business, customerBooks } = await setupMessagingTest(db);
    await customerBooks('09:00');
    await onlyTheseDue(business);
    // An app built without messageAdapters, as on the demo server.
    const plain = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });

    expect(await plain.messaging.sendDueMessages(LONG_AGO)).toBe(1);
    const [message] = await messagesOf(business);
    expect(message!.status).toBe('sent');
    expect(message!.providerMessageId).toMatch(/^fake-/);
  });

  it('uses a given adapter for its channel and the fake one for the others', async () => {
    const { business, customerBooks } = await setupMessagingTest(db);
    await customerBooks('09:00', { reminderChannels: ['whatsapp'] });
    await customerBooks('09:30', { reminderChannels: ['sms'] });
    await onlyTheseDue(business);
    const smsOnly = createRecordingAdapters();
    const app = await buildApp({
      db,
      corsOrigins: [],
      logLevel: 'silent',
      messageAdapters: { sms: smsOnly.adapters.sms },
    });

    await app.messaging.sendDueMessages(LONG_AGO);
    const messages = await messagesOf(business);
    expect(smsOnly.sent.map((m) => m.channel)).toEqual(['sms']);
    const whatsapp = messages.find((m) => m.channel === 'whatsapp');
    expect(whatsapp!.providerMessageId).toMatch(/^fake-/);
  });
});

describe('queuing', () => {
  it('logs, and queues nothing, for a booking it can’t find', async () => {
    const business = await createTestBusiness(db);
    const error = vi.fn();
    const messaging = createMessagingService({
      db,
      features,
      adapters: createRecordingAdapters().adapters,
      bookingAppUrl: 'https://book.test',
      log: { ...silentLog, error },
    });

    await messaging.queueChangeNotice({
      businessId: business.businessId,
      appointmentId: '00000000-0000-4000-8000-000000000000',
      kind: 'booking_moved',
    });

    expect(await messagesOf(business)).toHaveLength(0);
    expect(error).toHaveBeenCalledOnce();
    expect(error.mock.calls[0]![1]).toBe('could not queue message');
  });

  it('never queues a message about another business’s booking', async () => {
    const { customerBooks, appointmentIdOf } = await setupMessagingTest(db);
    const booking = await customerBooks('09:00');
    const other = await createTestBusiness(db);
    const error = vi.fn();
    const messaging = createMessagingService({
      db,
      features,
      adapters: createRecordingAdapters().adapters,
      bookingAppUrl: 'https://book.test',
      log: { ...silentLog, error },
    });

    await messaging.queueChangeNotice({
      businessId: other.businessId,
      appointmentId: await appointmentIdOf(booking.refCode),
      kind: 'booking_cancelled',
    });
    expect(await messagesOf(other)).toHaveLength(0);
    expect(error).toHaveBeenCalledOnce();
  });
});

describe('the messages table', () => {
  it('removes a booking’s messages with the booking, and a business’s with the business', async () => {
    const { business, customerBooks, appointmentIdOf } = await setupMessagingTest(db);
    const first = await customerBooks('09:00');
    await customerBooks('09:30');

    await db('appointments')
      .where({ id: await appointmentIdOf(first.refCode) })
      .delete();
    expect(await messagesOf(business)).toHaveLength(1);

    await db('businesses').where({ id: business.businessId }).delete();
    expect(await messagesOf(business)).toHaveLength(0);
  });

  it('refuses kinds, channels, statuses and languages the code doesn’t know', async () => {
    const { business, customerBooks } = await setupMessagingTest(db);
    await customerBooks('09:00');
    const [message] = await messagesOf(business);
    const copy = {
      businessId: message!.businessId,
      appointmentId: message!.appointmentId,
      kind: message!.kind,
      channel: message!.channel,
      toPhone: message!.toPhone,
      language: message!.language,
      body: message!.body,
      params: JSON.stringify(message!.params),
    };

    for (const bad of [
      { kind: 'booking_reminder' },
      { channel: 'voice' },
      { status: 'delivered' },
      { language: 'fr' },
    ]) {
      await expect(db('messages').insert({ ...copy, ...bad } as never)).rejects.toMatchObject({
        code: '23514',
      });
    }
    await expect(
      db('appointments')
        .where({ businessId: business.businessId })
        .update({ language: 'fr' } as never),
    ).rejects.toMatchObject({ code: '23514' });
  });
});

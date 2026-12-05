import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { confirmResponse, holdResponse, type CustomerLanguage } from '@appt/shared';
import { buildApp } from '../../src/app.js';
import type { Knex } from '../../src/db/knex.js';
import type { MessageChannel, ReminderChannel } from '../../src/db/tables.js';
import type { FeatureService } from '../../src/modules/features/features.service.js';
import type {
  MessageAdapter,
  MessageAdapters,
  OutgoingMessage,
} from '../../src/modules/messaging/messaging.adapters.js';
import { createMessagingService } from '../../src/modules/messaging/messaging.service.js';
import { hashPassword } from '../../src/utils/passwords.js';
import { addDays, localDateOf, localTimeToUtc, type LocalDate } from '../../src/utils/time.js';

export const TEST_TZ = 'Asia/Karachi';

/** Businesses created by this test file, so cleanup never touches another file's data. */
const createdBusinessIds: string[] = [];

export type TestBusiness = {
  businessId: string;
  slug: string;
  serviceId: string;
  /** A date two days ahead, so slots are never in the past or inside the minimum notice. */
  date: LocalDate;
  /** The instant of a local clock time on `date`, e.g. at('10:30'). */
  at: (time: string) => Date;
};

/**
 * A fresh business open every day 09:00–17:00 with one 30-minute service.
 * Each test gets its own, so tests never interfere with each other.
 */
export async function createTestBusiness(db: Knex): Promise<TestBusiness> {
  const slug = `test-${randomUUID().slice(0, 8)}`;
  const [business] = await db('businesses')
    .insert({ slug, name: `Test ${slug}`, timezone: TEST_TZ })
    .returning('id');
  if (!business) throw new Error('test setup failed');
  createdBusinessIds.push(business.id);

  const [service] = await db('services')
    .insert({
      businessId: business.id,
      name: 'Consultation',
      durationMinutes: 30,
      priceMinor: 200000,
    })
    .returning('id');
  if (!service) throw new Error('test setup failed');

  await db('opening_hours').insert(
    [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
      businessId: business.id,
      weekday,
      opensAt: '09:00',
      closesAt: '17:00',
    })),
  );

  const date = addDays(localDateOf(new Date(), TEST_TZ), 2);
  return {
    businessId: business.id,
    slug,
    serviceId: service.id,
    date,
    at(time: string) {
      const [hours, minutes] = time.split(':').map(Number);
      return localTimeToUtc(date, (hours ?? 0) * 60 + (minutes ?? 0), TEST_TZ);
    },
  };
}

/** Records a business created another way (e.g. through the onboarding service) for cleanup. */
export function trackTestBusiness(businessId: string): void {
  createdBusinessIds.push(businessId);
}

export const TEST_PASSWORD = 'correct horse battery';

/** An owner account for a test business. Its email is unique to this business. */
export async function createTestOwner(
  db: Knex,
  business: TestBusiness,
): Promise<{ userId: string; email: string; password: string }> {
  const email = `owner@${business.slug}.test`;
  const [user] = await db('users')
    .insert({
      businessId: business.businessId,
      email,
      name: 'Test Owner',
      passwordHash: await hashPassword(TEST_PASSWORD),
      role: 'owner',
    })
    .returning('id');
  if (!user) throw new Error('test setup failed');
  return { userId: user.id, email, password: TEST_PASSWORD };
}

/**
 * Deletes the businesses this test file created (everything else cascades), plus
 * leftovers from crashed runs more than an hour old. Test files run in parallel,
 * so it must never delete another file's fresh data.
 */
export async function deleteTestBusinesses(db: Knex): Promise<void> {
  await db('businesses').whereIn('id', createdBusinessIds).delete();
  await db('businesses')
    .where('slug', 'like', 'test-%')
    .andWhere('createdAt', '<', new Date(Date.now() - 60 * 60_000))
    .delete();
}

/** A logger that says nothing, for services created outside an app. */
export const silentLog = { info() {}, warn() {}, error() {} };

/**
 * Message adapters that record what they'd send instead of sending it.
 * Set `failNext` to make the next sends throw, as a provider outage would.
 */
export function createRecordingAdapters(): {
  adapters: MessageAdapters;
  sent: (OutgoingMessage & { channel: MessageChannel })[];
  failNext: { count: number };
} {
  const sent: (OutgoingMessage & { channel: MessageChannel })[] = [];
  const failNext = { count: 0 };

  function adapterFor(channel: MessageChannel): MessageAdapter {
    return {
      async send(message) {
        if (failNext.count > 0) {
          failNext.count--;
          throw new Error('provider unavailable');
        }
        sent.push({ ...message, channel });
        return { providerMessageId: `test-${sent.length}` };
      },
    };
  }
  return { adapters: { whatsapp: adapterFor('whatsapp'), sms: adapterFor('sms') }, sent, failNext };
}

/** A messaging service with recording adapters, for tests that call services directly. */
export function createTestMessaging(db: Knex, features: FeatureService) {
  const recording = createRecordingAdapters();
  const messaging = createMessagingService({
    db,
    features,
    adapters: recording.adapters,
    bookingAppUrl: 'https://book.test',
    log: silentLog,
  });
  return { messaging, ...recording };
}

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT';

/**
 * For message tests: a test business with its owner logged in, on an app whose
 * messages are recorded, plus helpers to book as a customer and act as the owner.
 */
export async function setupMessagingTest(db: Knex) {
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

import { afterAll, describe, expect, it } from 'vitest';
import { myBookingResponse, slotsResponse } from '@appt/shared';
import { env } from '../../src/env.js';
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db/knex.js';
import {
  confirmHold,
  createHold,
  createManualBooking,
} from '../../src/modules/bookings/bookings.service.js';
import { createFeatureService } from '../../src/modules/features/features.service.js';
import {
  cancelMyBooking,
  getMyBooking,
  rescheduleMyBooking,
} from '../../src/modules/my-booking/my-booking.service.js';
import { MY_BOOKING_RATE_LIMIT } from '../../src/modules/my-booking/my-booking.routes.js';
import { addMinutes } from '../../src/utils/time.js';
import {
  createTestBusiness,
  createTestMessaging,
  deleteTestBusinesses,
  type TestBusiness,
} from './helpers.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const db = createDb(env.DATABASE_URL);
const features = createFeatureService(db, { log: { error() {}, warn() {} } });
const { messaging } = createTestMessaging(db, features);

afterAll(async () => {
  await deleteTestBusinesses(db);
  await db.destroy();
});

type Server = Awaited<ReturnType<typeof buildApp>>;

async function setup() {
  const business = await createTestBusiness(db);
  const server = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });
  return { business, server };
}

/** A customer's booking through the booking app, with the token from their manage link. */
async function customerBooks(business: TestBusiness, time: string, phone = '03001234567') {
  const hold = await createHold(db, {
    businessId: business.businessId,
    serviceId: business.serviceId,
    startsAt: business.at(time),
  });
  return confirmHold(db, {
    businessId: business.businessId,
    holdId: hold.holdId,
    customer: { name: 'Ayesha Khan', phone },
    reminderChannels: ['whatsapp'],
  });
}

function manageUrl(ref: string, token: string, action = '') {
  return `/public/bookings/${encodeURIComponent(ref)}${action}?token=${encodeURIComponent(token)}`;
}

async function publicSlotAt(server: Server, business: TestBusiness, time: string) {
  const res = await server.inject({
    url: `/public/b/${business.slug}/slots?serviceId=${business.serviceId}&from=${business.date}&days=1`,
  });
  const day = slotsResponse.parse(res.json()).days[0]!;
  return day.slots.find((slot) => slot.startsAt === business.at(time).toISOString());
}

describe('GET /public/bookings/:ref', () => {
  it('shows the booking, the business, and until when it can be changed', async () => {
    const { business, server } = await setup();
    const booking = await customerBooks(business, '10:00');

    const res = await server.inject({ url: manageUrl(booking.refCode, booking.manageToken) });
    expect(res.statusCode).toBe(200);
    const body = myBookingResponse.parse(res.json());
    expect(body.business.slug).toBe(business.slug);
    expect(body.booking).toMatchObject({
      refCode: booking.refCode,
      status: 'confirmed',
      startsAt: business.at('10:00').toISOString(),
      service: { id: business.serviceId, name: 'Consultation', durationMinutes: 30 },
      customerName: 'Ayesha Khan',
      phone: '+923001234567',
      reminderChannels: ['whatsapp'],
    });
    expect(body.canChange).toBe(true);
    expect(body.changeableUntil).toBe(addMinutes(business.at('10:00'), -120).toISOString());
  });

  it('accepts the reference however it is typed', async () => {
    const { business, server } = await setup();
    const booking = await customerBooks(business, '10:00');
    const typed = booking.refCode.toLowerCase().replace('-', ' ');
    const res = await server.inject({ url: manageUrl(typed, booking.manageToken) });
    expect(res.statusCode).toBe(200);
  });

  it('is the same 404 for a wrong token, no token, an unknown reference, or a dashboard booking', async () => {
    const { business, server } = await setup();
    const booking = await customerBooks(business, '10:00');
    const manual = await createManualBooking(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      startsAt: business.at('12:00'),
      customer: { name: 'Walk-in', phone: '03001112223' },
      reminderChannels: [],
      changedBy: { actor: 'owner' },
    });
    const manualRef = (await db('appointments').where({ id: manual.appointmentId }).first())!
      .refCode!;

    const attempts = [
      manageUrl(booking.refCode, `${booking.manageToken}x`),
      `/public/bookings/${booking.refCode}`,
      manageUrl('ZZZ-ZZZ', booking.manageToken),
      manageUrl('not a ref', booking.manageToken),
      manageUrl(manualRef, ''),
      manageUrl(manualRef, booking.manageToken),
    ];
    for (const url of attempts) {
      const res = await server.inject({ url });
      expect(res.statusCode, url).toBe(404);
      expect(res.json().error).toEqual({ code: 'NOT_FOUND', message: 'Booking not found' });
    }
  });
});

describe('POST /public/bookings/:ref/cancel', () => {
  it('cancels, frees the time, and records that the customer did it', async () => {
    const { business, server } = await setup();
    const booking = await customerBooks(business, '10:00');
    expect((await publicSlotAt(server, business, '10:00'))?.isAvailable).toBe(false);

    const res = await server.inject({
      method: 'POST',
      url: manageUrl(booking.refCode, booking.manageToken, '/cancel'),
    });
    expect(res.statusCode).toBe(200);
    const body = myBookingResponse.parse(res.json());
    expect(body.booking.status).toBe('cancelled');
    expect(body.canChange).toBe(false);
    expect(body.changeableUntil).toBeNull();
    expect((await publicSlotAt(server, business, '10:00'))?.isAvailable).toBe(true);

    const event = await db('appointment_events')
      .where({ appointmentId: booking.appointmentId, type: 'cancelled' })
      .first();
    expect(event?.actor).toBe('customer');

    const again = await server.inject({
      method: 'POST',
      url: manageUrl(booking.refCode, booking.manageToken, '/cancel'),
    });
    expect(again.statusCode).toBe(409);
  });

  it('needs the right token', async () => {
    const { business, server } = await setup();
    const booking = await customerBooks(business, '10:00');
    const res = await server.inject({
      method: 'POST',
      url: manageUrl(booking.refCode, 'guess', '/cancel'),
    });
    expect(res.statusCode).toBe(404);
    const row = await db('appointments').where({ id: booking.appointmentId }).first();
    expect(row?.status).toBe('confirmed');
  });
});

describe('POST /public/bookings/:ref/reschedule', () => {
  it('moves to a free time; the old time is free and the new one taken', async () => {
    const { business, server } = await setup();
    const booking = await customerBooks(business, '10:00');

    const res = await server.inject({
      method: 'POST',
      url: manageUrl(booking.refCode, booking.manageToken, '/reschedule'),
      payload: { startsAt: business.at('15:00').toISOString() },
    });
    expect(res.statusCode).toBe(200);
    const body = myBookingResponse.parse(res.json());
    expect(body.booking.startsAt).toBe(business.at('15:00').toISOString());
    expect(body.booking.refCode).toBe(booking.refCode);
    expect((await publicSlotAt(server, business, '10:00'))?.isAvailable).toBe(true);
    expect((await publicSlotAt(server, business, '15:00'))?.isAvailable).toBe(false);

    const event = await db('appointment_events')
      .where({ appointmentId: booking.appointmentId, type: 'rescheduled' })
      .first();
    expect(event).toMatchObject({
      actor: 'customer',
      data: {
        from: business.at('10:00').toISOString(),
        to: business.at('15:00').toISOString(),
      },
    });
  });

  it("can't move onto someone else's time or outside the hours", async () => {
    const { business, server } = await setup();
    const booking = await customerBooks(business, '10:00');
    await customerBooks(business, '11:00', '03331234567');

    const taken = await server.inject({
      method: 'POST',
      url: manageUrl(booking.refCode, booking.manageToken, '/reschedule'),
      payload: { startsAt: business.at('11:00').toISOString() },
    });
    expect(taken.json().error.code).toBe('SLOT_TAKEN');
    const closed = await server.inject({
      method: 'POST',
      url: manageUrl(booking.refCode, booking.manageToken, '/reschedule'),
      payload: { startsAt: business.at('20:00').toISOString() },
    });
    expect(closed.json().error.code).toBe('SLOT_UNAVAILABLE');
    const bad = await server.inject({
      method: 'POST',
      url: manageUrl(booking.refCode, booking.manageToken, '/reschedule'),
      payload: { startsAt: 'tomorrow' },
    });
    expect(bad.statusCode).toBe(400);
  });

  it('lists free times with its own time free', async () => {
    const { business, server } = await setup();
    const booking = await customerBooks(business, '10:00');
    const res = await server.inject({
      url: `${manageUrl(booking.refCode, booking.manageToken, '/slots')}&from=${business.date}&days=1`,
    });
    expect(res.statusCode).toBe(200);
    const day = slotsResponse.parse(res.json()).days[0]!;
    const own = day.slots.find((slot) => slot.startsAt === business.at('10:00').toISOString());
    expect(own?.isAvailable).toBe(true);
  });
});

describe('the 2-hour cut-off', () => {
  it('stops online changes 2 hours before; the page says it can no longer change', async () => {
    const business = await createTestBusiness(db);
    const booking = await customerBooks(business, '12:00');
    const link = { ref: booking.refCode, token: booking.manageToken };
    const lateNow = business.at('10:30');

    const view = await getMyBooking(db, features, link, lateNow);
    expect(view.canChange).toBe(false);
    expect(view.changeableUntil).toBeNull();

    await expect(cancelMyBooking(db, features, messaging, link, lateNow)).rejects.toMatchObject({
      code: 'CHANGE_TOO_LATE',
    });
    await expect(
      rescheduleMyBooking(
        db,
        features,
        messaging,
        link,
        business.at('15:00').toISOString(),
        lateNow,
      ),
    ).rejects.toMatchObject({ code: 'CHANGE_TOO_LATE' });

    // Just before the cut-off it still works.
    const cancelled = await cancelMyBooking(db, features, messaging, link, business.at('09:59'));
    expect(cancelled.booking.status).toBe('cancelled');
  });

  it('keeps the hour of notice when moving, like a new booking', async () => {
    const business = await createTestBusiness(db);
    const booking = await customerBooks(business, '15:00');
    const link = { ref: booking.refCode, token: booking.manageToken };
    await expect(
      rescheduleMyBooking(
        db,
        features,
        messaging,
        link,
        business.at('10:30').toISOString(),
        business.at('10:00'),
      ),
    ).rejects.toMatchObject({ code: 'SLOT_UNAVAILABLE' });
  });
});

describe('rate limit', () => {
  it('slows down someone trying many links from one address', async () => {
    const { server } = await setup();
    let last = 0;
    for (let i = 0; i <= MY_BOOKING_RATE_LIMIT.limit; i++) {
      last = (await server.inject({ url: manageUrl('AAA-AAA', `guess-${i}`) })).statusCode;
    }
    expect(last).toBe(429);
  });
});

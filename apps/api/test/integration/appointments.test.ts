import { afterAll, describe, expect, it } from 'vitest';
import {
  appointmentDetail,
  appointmentsResponse,
  customerDetail,
  customersResponse,
  ownerSlotsResponse,
  slotsResponse,
} from '@appt/shared';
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
  phoneSearchVariants,
  upsertCustomer,
} from '../../src/modules/customers/customers.repository.js';
import { addMinutes } from '../../src/utils/time.js';
import {
  createTestBusiness,
  createTestOwner,
  deleteTestBusinesses,
  type TestBusiness,
} from './helpers.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const db = createDb(env.DATABASE_URL);
const features = createFeatureService(db, { log: { error() {}, warn() {} } });

afterAll(async () => {
  await deleteTestBusinesses(db);
  await db.destroy();
});

type Method = 'GET' | 'POST' | 'PATCH';

/** A test business, its owner logged in, and a request helper that sends their cookie. */
async function loggedInOwner() {
  const business = await createTestBusiness(db);
  const owner = await createTestOwner(db, business);
  const server = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });
  const login = await server.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { email: owner.email, password: owner.password },
  });
  const cookie = String(login.headers['set-cookie']).split(';')[0] ?? '';
  function request(method: Method, url: string, payload?: object) {
    return server.inject({ method, url, payload, headers: { cookie } });
  }
  return { business, server, request, owner };
}

/** A confirmed booking made by a customer through the booking app. */
async function customerBooks(
  business: TestBusiness,
  time: string,
  customer = { name: 'Ayesha Khan', phone: '03001234567' },
) {
  const hold = await createHold(db, {
    businessId: business.businessId,
    serviceId: business.serviceId,
    startsAt: business.at(time),
  });
  return confirmHold(db, {
    businessId: business.businessId,
    holdId: hold.holdId,
    customer,
    reminderChannels: ['whatsapp', 'sms'],
  });
}

/** A confirmed appointment that has already started (the slot rules refuse past times). */
async function pastAppointment(business: TestBusiness, minutesAgo = 20) {
  const customerId = await upsertCustomer(db, business.businessId, {
    name: 'Bilal Ahmed',
    phone: '+923211234567',
  });
  const startsAt = addMinutes(new Date(), -minutesAgo);
  const [row] = await db('appointments')
    .insert({
      businessId: business.businessId,
      serviceId: business.serviceId,
      customerId,
      during: db.raw("tstzrange(?, ?, '[)')", [
        startsAt,
        addMinutes(startsAt, 30),
      ]) as unknown as string,
      status: 'confirmed',
      refCode: `T${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      priceMinor: 200000,
      currency: 'PKR',
      confirmedAt: startsAt,
    })
    .returning('id');
  return row!.id;
}

async function publicSlotAt(
  server: Awaited<ReturnType<typeof buildApp>>,
  business: TestBusiness,
  time: string,
) {
  const res = await server.inject({
    url: `/public/b/${business.slug}/slots?serviceId=${business.serviceId}&from=${business.date}&days=1`,
  });
  const day = slotsResponse.parse(res.json()).days[0]!;
  return day.slots.find((slot) => slot.startsAt === business.at(time).toISOString());
}

describe('access', () => {
  it('needs a login for every appointment and customer route', async () => {
    const server = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });
    const id = '00000000-0000-4000-8000-000000000000';
    const routes: [Method, string][] = [
      ['GET', '/appointments'],
      ['GET', `/appointments/${id}`],
      ['PATCH', `/appointments/${id}`],
      ['POST', `/appointments/${id}/reschedule`],
      ['POST', '/appointments'],
      ['GET', `/slots?serviceId=${id}&date=2026-12-01`],
      ['GET', '/customers'],
      ['GET', `/customers/${id}`],
    ];
    for (const [method, url] of routes) {
      const res = await server.inject({ method, url, payload: method === 'GET' ? undefined : {} });
      expect(res.statusCode, `${method} ${url}`).toBe(401);
    }
  });

  it("can't see or change another business's appointments or customers", async () => {
    const a = await loggedInOwner();
    const b = await loggedInOwner();
    const booking = await customerBooks(b.business, '10:00');
    const customerId = (await db('appointments').where({ id: booking.appointmentId }).first())!
      .customerId!;

    const attempts = [
      await a.request('GET', `/appointments/${booking.appointmentId}`),
      await a.request('PATCH', `/appointments/${booking.appointmentId}`, { status: 'cancelled' }),
      await a.request('POST', `/appointments/${booking.appointmentId}/reschedule`, {
        startsAt: b.business.at('11:00').toISOString(),
      }),
      await a.request('GET', `/slots?serviceId=${b.business.serviceId}&date=${b.business.date}`),
      await a.request('GET', `/customers/${customerId}`),
    ];
    for (const res of attempts) expect(res.statusCode).toBe(404);

    const list = appointmentsResponse.parse(
      (await a.request('GET', `/appointments?date=${b.business.date}`)).json(),
    );
    expect(list.appointments).toEqual([]);
    const customers = customersResponse.parse((await a.request('GET', '/customers')).json());
    expect(customers.customers).toEqual([]);

    // Still confirmed, at the same time.
    const row = await db('appointments').where({ id: booking.appointmentId }).first();
    expect(row?.status).toBe('confirmed');
  });
});

describe('GET /appointments', () => {
  it("lists the day's bookings with service, customer and reminders, earliest first", async () => {
    const { business, request } = await loggedInOwner();
    await customerBooks(business, '14:00', { name: 'Sana Iqbal', phone: '03331234567' });
    await customerBooks(business, '09:30');
    // A hold (customer still typing) isn't a booking yet.
    await createHold(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      startsAt: business.at('11:00'),
    });

    const res = await request('GET', `/appointments?date=${business.date}`);
    expect(res.statusCode).toBe(200);
    const body = appointmentsResponse.parse(res.json());
    expect(body.date).toBe(business.date);
    expect(body.timezone).toBe('Asia/Karachi');
    expect(body.appointments.map((a) => a.customer.name)).toEqual(['Ayesha Khan', 'Sana Iqbal']);

    const [first] = body.appointments;
    expect(first).toMatchObject({
      startsAt: business.at('09:30').toISOString(),
      status: 'confirmed',
      service: { id: business.serviceId, name: 'Consultation' },
      customer: { name: 'Ayesha Khan', phone: '+923001234567' },
      price: { amountMinor: 200000, currency: 'PKR' },
      // The booking is two days ahead, so its reminders are set for tomorrow.
      reminders: [
        { channel: 'whatsapp', status: 'scheduled' },
        { channel: 'sms', status: 'scheduled' },
      ],
    });
  });

  it('shows cancelled appointments too, and defaults to today', async () => {
    const { business, request } = await loggedInOwner();
    const booking = await customerBooks(business, '10:00');
    await request('PATCH', `/appointments/${booking.appointmentId}`, { status: 'cancelled' });

    const day = appointmentsResponse.parse(
      (await request('GET', `/appointments?date=${business.date}`)).json(),
    );
    expect(day.appointments.map((a) => a.status)).toEqual(['cancelled']);

    const today = appointmentsResponse.parse((await request('GET', '/appointments')).json());
    expect(today.date).not.toBe(business.date);
    expect(today.appointments).toEqual([]);
  });

  it('rejects a malformed date', async () => {
    const { request } = await loggedInOwner();
    const res = await request('GET', '/appointments?date=2026-13-45');
    expect(res.statusCode).toBe(400);
  });
});

describe('GET /appointments/:id', () => {
  it('returns the details and the history', async () => {
    const { business, request } = await loggedInOwner();
    const booking = await customerBooks(business, '10:00');

    const res = await request('GET', `/appointments/${booking.appointmentId}`);
    expect(res.statusCode).toBe(200);
    const body = appointmentDetail.parse(res.json());
    expect(body.refCode).toBe(booking.refCode);
    expect(body.bookedAt).not.toBeNull();
    expect(body.history.map((e) => [e.type, e.actor])).toEqual([
      ['held', 'customer'],
      ['confirmed', 'customer'],
    ]);
  });

  it("is a 404 for a hold, or an id that isn't an appointment", async () => {
    const { business, request } = await loggedInOwner();
    const hold = await createHold(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      startsAt: business.at('10:00'),
    });
    expect((await request('GET', `/appointments/${hold.holdId}`)).statusCode).toBe(404);
    expect((await request('GET', '/appointments/not-a-uuid')).statusCode).toBe(404);
  });
});

describe('PATCH /appointments/:id', () => {
  it('cancels with a reason, records who did it, and frees the time for customers', async () => {
    const { business, request, server } = await loggedInOwner();
    const booking = await customerBooks(business, '10:00');
    expect((await publicSlotAt(server, business, '10:00'))?.isAvailable).toBe(false);

    const res = await request('PATCH', `/appointments/${booking.appointmentId}`, {
      status: 'cancelled',
      reason: '  Doctor unavailable ',
    });
    expect(res.statusCode).toBe(200);
    const body = appointmentDetail.parse(res.json());
    expect(body.status).toBe('cancelled');
    expect(body.cancelReason).toBe('Doctor unavailable');
    expect(body.history.at(-1)).toMatchObject({
      type: 'cancelled',
      actor: 'owner',
      actorName: 'Test Owner',
      data: { reason: 'Doctor unavailable' },
    });
    expect((await publicSlotAt(server, business, '10:00'))?.isAvailable).toBe(true);
  });

  it('refuses changes the rules forbid, with 409', async () => {
    const { business, request } = await loggedInOwner();
    const upcoming = await customerBooks(business, '10:00');

    // Not started yet: can't be completed or missed.
    for (const status of ['completed', 'no_show']) {
      const res = await request('PATCH', `/appointments/${upcoming.appointmentId}`, { status });
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe('INVALID_STATUS_CHANGE');
    }

    // Cancelled is final.
    await request('PATCH', `/appointments/${upcoming.appointmentId}`, { status: 'cancelled' });
    const again = await request('PATCH', `/appointments/${upcoming.appointmentId}`, {
      status: 'cancelled',
    });
    expect(again.statusCode).toBe(409);
  });

  it('marks a started appointment completed, and corrects it to no-show', async () => {
    const { business, request } = await loggedInOwner();
    const id = await pastAppointment(business);

    const completed = await request('PATCH', `/appointments/${id}`, { status: 'completed' });
    expect(appointmentDetail.parse(completed.json()).status).toBe('completed');
    const corrected = await request('PATCH', `/appointments/${id}`, { status: 'no_show' });
    expect(appointmentDetail.parse(corrected.json()).status).toBe('no_show');

    const cancel = await request('PATCH', `/appointments/${id}`, { status: 'cancelled' });
    expect(cancel.statusCode).toBe(409);
  });

  it('validates the status', async () => {
    const { business, request } = await loggedInOwner();
    const booking = await customerBooks(business, '10:00');
    for (const status of ['confirmed', 'held', 'done']) {
      const res = await request('PATCH', `/appointments/${booking.appointmentId}`, { status });
      expect(res.statusCode).toBe(400);
    }
  });
});

describe('POST /appointments/:id/reschedule', () => {
  it('moves to a free time; customers then see the old time free and the new one taken', async () => {
    const { business, request, server } = await loggedInOwner();
    const booking = await customerBooks(business, '10:00');

    const res = await request('POST', `/appointments/${booking.appointmentId}/reschedule`, {
      startsAt: business.at('15:00').toISOString(),
    });
    expect(res.statusCode).toBe(200);
    const body = appointmentDetail.parse(res.json());
    expect(body.startsAt).toBe(business.at('15:00').toISOString());
    expect(body.history.at(-1)).toMatchObject({
      type: 'rescheduled',
      actor: 'owner',
      data: {
        from: business.at('10:00').toISOString(),
        to: business.at('15:00').toISOString(),
      },
    });

    expect((await publicSlotAt(server, business, '10:00'))?.isAvailable).toBe(true);
    expect((await publicSlotAt(server, business, '15:00'))?.isAvailable).toBe(false);
  });

  it("can't move onto a taken time, or a time that isn't a slot", async () => {
    const { business, request } = await loggedInOwner();
    const booking = await customerBooks(business, '10:00');
    await customerBooks(business, '11:00', { name: 'Sana Iqbal', phone: '03331234567' });

    const taken = await request('POST', `/appointments/${booking.appointmentId}/reschedule`, {
      startsAt: business.at('11:15').toISOString(),
    });
    expect(taken.statusCode).toBe(409);
    expect(taken.json().error.code).toBe('SLOT_TAKEN');

    const closed = await request('POST', `/appointments/${booking.appointmentId}/reschedule`, {
      startsAt: business.at('20:00').toISOString(),
    });
    expect(closed.statusCode).toBe(409);
    expect(closed.json().error.code).toBe('SLOT_UNAVAILABLE');

    const detail = appointmentDetail.parse(
      (await request('GET', `/appointments/${booking.appointmentId}`)).json(),
    );
    expect(detail.startsAt).toBe(business.at('10:00').toISOString());
  });

  it('can move within its own time, and still works after its service is hidden', async () => {
    const { business, request } = await loggedInOwner();
    const booking = await customerBooks(business, '10:00');
    await db('services').where({ id: business.serviceId }).update({ isActive: false });

    // 10:15 overlaps the appointment's own 10:00–10:30, which doesn't count.
    const res = await request('POST', `/appointments/${booking.appointmentId}/reschedule`, {
      startsAt: business.at('10:15').toISOString(),
    });
    expect(res.statusCode).toBe(200);
  });

  it("can't reschedule a cancelled appointment", async () => {
    const { business, request } = await loggedInOwner();
    const booking = await customerBooks(business, '10:00');
    await request('PATCH', `/appointments/${booking.appointmentId}`, { status: 'cancelled' });
    const res = await request('POST', `/appointments/${booking.appointmentId}/reschedule`, {
      startsAt: business.at('12:00').toISOString(),
    });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('INVALID_STATUS_CHANGE');
  });
});

describe('POST /appointments (manual booking)', () => {
  it('books a phone customer straight away, and customers see the time taken', async () => {
    const { business, request, server } = await loggedInOwner();
    const res = await request('POST', '/appointments', {
      serviceId: business.serviceId,
      startsAt: business.at('12:00').toISOString(),
      name: ' Hamza Ali ',
      phone: '0321 7654321',
      reminderChannels: ['sms', 'sms'],
      notes: 'Called in',
    });
    expect(res.statusCode).toBe(201);
    const body = appointmentDetail.parse(res.json());
    expect(body).toMatchObject({
      status: 'confirmed',
      customer: { name: 'Hamza Ali', phone: '+923217654321' },
      notes: 'Called in',
      reminders: [{ channel: 'sms', status: 'scheduled' }],
    });
    expect(body.refCode).toMatch(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
    expect(body.history).toEqual([
      expect.objectContaining({
        type: 'confirmed',
        actor: 'owner',
        actorName: 'Test Owner',
        data: { source: 'dashboard' },
      }),
    ]);
    expect((await publicSlotAt(server, business, '12:00'))?.isAvailable).toBe(false);
  });

  it('refuses a taken time, a closed time and an invalid phone number', async () => {
    const { business, request } = await loggedInOwner();
    await customerBooks(business, '10:00');
    const base = { serviceId: business.serviceId, name: 'Hamza Ali', phone: '03217654321' };

    const taken = await request('POST', '/appointments', {
      ...base,
      startsAt: business.at('10:00').toISOString(),
    });
    expect(taken.json().error.code).toBe('SLOT_TAKEN');
    const closed = await request('POST', '/appointments', {
      ...base,
      startsAt: business.at('07:00').toISOString(),
    });
    expect(closed.json().error.code).toBe('SLOT_UNAVAILABLE');
    const badPhone = await request('POST', '/appointments', {
      ...base,
      phone: '12',
      startsAt: business.at('12:00').toISOString(),
    });
    expect(badPhone.statusCode).toBe(400);
  });

  it('refuses a reminder channel the platform has switched off for the business', async () => {
    const { business, request } = await loggedInOwner();
    // The owner offers voice, so it's the platform's flag that refuses it.
    await db('businesses')
      .where({ id: business.businessId })
      .update({ reminderChannels: ['whatsapp', 'sms', 'voice'] });
    await features.setFeature({
      businessId: business.businessId,
      featureKey: 'reminders.voice',
      enabled: false,
      changedBy: { via: 'test' },
    });
    const res = await request('POST', '/appointments', {
      serviceId: business.serviceId,
      startsAt: business.at('12:00').toISOString(),
      name: 'Hamza Ali',
      phone: '03217654321',
      reminderChannels: ['voice'],
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('FEATURE_DISABLED');
  });

  it('lets the owner book within the hour, which customers can’t', async () => {
    const business = await createTestBusiness(db);
    const now = business.at('09:10');
    const startsAt = business.at('09:30');
    const customer = { name: 'Walk-in', phone: '03001112223' };

    await expect(
      createHold(db, {
        businessId: business.businessId,
        serviceId: business.serviceId,
        startsAt,
        now,
      }),
    ).rejects.toMatchObject({ code: 'SLOT_UNAVAILABLE' });
    const booked = await createManualBooking(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      startsAt,
      customer,
      reminderChannels: [],
      changedBy: { actor: 'owner' },
      now,
    });
    expect(booked.appointmentId).toBeTruthy();

    // But not in the past.
    await expect(
      createManualBooking(db, {
        businessId: business.businessId,
        serviceId: business.serviceId,
        startsAt: business.at('09:00'),
        customer,
        reminderChannels: [],
        changedBy: { actor: 'owner' },
        now,
      }),
    ).rejects.toMatchObject({ code: 'SLOT_UNAVAILABLE' });
  });
});

describe('GET /slots', () => {
  it("lists the day's slots, and counts a rescheduled appointment's own time as free", async () => {
    const { business, request } = await loggedInOwner();
    const booking = await customerBooks(business, '10:00');
    const url = `/slots?serviceId=${business.serviceId}&date=${business.date}`;

    const plain = ownerSlotsResponse.parse((await request('GET', url)).json());
    expect(plain.day.isClosed).toBe(false);
    function at10(body: typeof plain) {
      return body.day.slots.find((slot) => slot.startsAt === business.at('10:00').toISOString());
    }
    expect(at10(plain)?.isAvailable).toBe(false);

    const forMove = ownerSlotsResponse.parse(
      (await request('GET', `${url}&appointmentId=${booking.appointmentId}`)).json(),
    );
    expect(at10(forMove)?.isAvailable).toBe(true);
  });

  it('needs a service and a date', async () => {
    const { request } = await loggedInOwner();
    expect((await request('GET', '/slots')).statusCode).toBe(400);
  });
});

describe('customers', () => {
  it('finds customers by name or by phone in any format', async () => {
    const { business, request } = await loggedInOwner();
    await customerBooks(business, '10:00', { name: 'Ayesha Khan', phone: '03001234567' });
    await customerBooks(business, '11:00', { name: 'Sana Iqbal', phone: '03331239999' });

    async function search(text: string) {
      const res = await request('GET', `/customers?search=${encodeURIComponent(text)}`);
      return customersResponse.parse(res.json()).customers.map((c) => c.name);
    }
    expect(await search('ayesha')).toEqual(['Ayesha Khan']);
    expect(await search('0300 123')).toEqual(['Ayesha Khan']);
    expect(await search('+92333')).toEqual(['Sana Iqbal']);
    expect((await search('')).sort()).toEqual(['Ayesha Khan', 'Sana Iqbal']);
    expect(await search('%')).toEqual([]);
  });

  it("shows a customer's counts and appointments, newest first", async () => {
    const { business, request } = await loggedInOwner();
    const first = await customerBooks(business, '10:00');
    await customerBooks(business, '12:00');
    await request('PATCH', `/appointments/${first.appointmentId}`, { status: 'cancelled' });
    const customerId = (await db('appointments').where({ id: first.appointmentId }).first())!
      .customerId!;

    const res = await request('GET', `/customers/${customerId}`);
    expect(res.statusCode).toBe(200);
    const body = customerDetail.parse(res.json());
    expect(body.customer).toMatchObject({
      name: 'Ayesha Khan',
      appointmentCount: 1,
      lastVisitAt: null,
      nextAppointmentAt: business.at('12:00').toISOString(),
    });
    expect(body.appointments.map((a) => a.status)).toEqual(['confirmed', 'cancelled']);
  });

  it('tries a local number also in international form', () => {
    expect(phoneSearchVariants('0300 123')).toEqual(['0300123', '92300123']);
    expect(phoneSearchVariants('+92 300')).toEqual(['92300']);
    expect(phoneSearchVariants('ab 1')).toEqual([]);
  });
});

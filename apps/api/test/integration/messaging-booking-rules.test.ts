import { afterAll, describe, expect, it } from 'vitest';
import { env } from '../../src/env.js';
import { createDb } from '../../src/db/knex.js';
import { upsertCustomer } from '../../src/modules/customers/customers.repository.js';
import { addMinutes } from '../../src/utils/time.js';
import { deleteTestBusinesses, setupMessagingTest, type TestBusiness } from './helpers.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const db = createDb(env.DATABASE_URL);

afterAll(async () => {
  await deleteTestBusinesses(db);
  await db.destroy();
});

function messagesOf(business: TestBusiness) {
  return db('messages').where({ businessId: business.businessId }).orderBy('createdAt');
}

/** A confirmed appointment that has already started, so it can be marked done or no-show. */
async function startedAppointment(business: TestBusiness) {
  const customerId = await upsertCustomer(db, business.businessId, {
    name: 'Bilal Ahmed',
    phone: '+923211234567',
  });
  const startsAt = addMinutes(new Date(), -20);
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
      reminderChannels: ['whatsapp'],
      confirmedAt: startsAt,
    })
    .returning('id');
  return row!.id;
}

describe('the customer’s language', () => {
  it('is stored on the booking', async () => {
    const { customerBooks } = await setupMessagingTest(db);
    const booking = await customerBooks('09:00', { language: 'ur' });
    const row = await db('appointments').where({ refCode: booking.refCode }).first('language');
    expect(row!.language).toBe('ur');
  });

  it('is English for a dashboard booking that doesn’t say', async () => {
    const { business, asOwner } = await setupMessagingTest(db);
    const res = await asOwner('POST', '/appointments', {
      serviceId: business.serviceId,
      startsAt: business.at('12:00').toISOString(),
      name: 'Bilal Ahmed',
      phone: '03211234567',
      reminderChannels: ['whatsapp'],
    });
    expect(res.statusCode).toBe(201);
    const [message] = await messagesOf(business);
    expect(message!.language).toBe('en');
  });

  it('must be one customers can get messages in', async () => {
    const { business, server } = await setupMessagingTest(db);
    const hold = await server.inject({
      method: 'POST',
      url: `/public/b/${business.slug}/holds`,
      payload: { serviceId: business.serviceId, startsAt: business.at('09:00').toISOString() },
    });
    const res = await server.inject({
      method: 'POST',
      url: `/public/b/${business.slug}/holds/${hold.json().holdId}/confirm`,
      payload: { name: 'Ayesha', phone: '03001234567', reminderChannels: [], language: 'fr' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('VALIDATION_ERROR');
    expect(await messagesOf(business)).toHaveLength(0);
  });
});

describe('what doesn’t send a message', () => {
  it('marking an appointment done or a no-show', async () => {
    const { business, asOwner } = await setupMessagingTest(db);
    const done = await startedAppointment(business);
    expect(
      (await asOwner('PATCH', `/appointments/${done}`, { status: 'completed' })).statusCode,
    ).toBe(200);
    expect(
      (await asOwner('PATCH', `/appointments/${done}`, { status: 'no_show' })).statusCode,
    ).toBe(200);
    expect(await messagesOf(business)).toHaveLength(0);
  });

  it('a change that was refused', async () => {
    const { business, server, asOwner, customerBooks, appointmentIdOf } =
      await setupMessagingTest(db);
    const booking = await customerBooks('10:00');
    const other = await customerBooks('11:00');

    // The owner tries to move it onto another customer's time.
    const moved = await asOwner(
      'POST',
      `/appointments/${await appointmentIdOf(booking.refCode)}/reschedule`,
      { startsAt: business.at('11:00').toISOString() },
    );
    expect(moved.statusCode).toBe(409);
    // A wrong manage link can't cancel anything.
    const cancelled = await server.inject({
      method: 'POST',
      url: `/public/bookings/${other.refCode}/cancel?token=wrong`,
    });
    expect(cancelled.statusCode).toBe(404);

    const kinds = (await messagesOf(business)).map((m) => m.kind);
    expect(kinds).toEqual(['booking_confirmed', 'booking_confirmed']);
  });

  it('releasing a hold or letting it expire', async () => {
    const { business, server } = await setupMessagingTest(db);
    const hold = await server.inject({
      method: 'POST',
      url: `/public/b/${business.slug}/holds`,
      payload: { serviceId: business.serviceId, startsAt: business.at('09:00').toISOString() },
    });
    await server.inject({
      method: 'DELETE',
      url: `/public/b/${business.slug}/holds/${hold.json().holdId}`,
    });
    expect(await messagesOf(business)).toHaveLength(0);
  });
});

import { afterAll, describe, expect, it } from 'vitest';
import { env } from '../../src/env.js';
import { createDb } from '../../src/db/knex.js';
import { expireStaleHolds } from '../../src/modules/bookings/bookings.repository.js';
import {
  cancelAppointment,
  changeAppointmentStatus,
  confirmHold,
  createHold,
  rescheduleAppointment,
} from '../../src/modules/bookings/bookings.service.js';
import { getSlots } from '../../src/modules/slots/slots.service.js';
import { createTestBusiness, deleteTestBusinesses, type TestBusiness } from './helpers.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const db = createDb(env.DATABASE_URL);
const customer = { name: 'Ayesha Khan', phone: '0300 1234567' };
const owner = { actor: 'owner' as const };

afterAll(async () => {
  await deleteTestBusinesses(db);
  await db.destroy();
});

async function book(business: TestBusiness, time: string) {
  const hold = await createHold(db, {
    businessId: business.businessId,
    serviceId: business.serviceId,
    startsAt: business.at(time),
  });
  return confirmHold(db, {
    businessId: business.businessId,
    holdId: hold.holdId,
    customer,
    reminderChannels: ['whatsapp'],
  });
}

async function statusOf(appointmentId: string) {
  const row = await db('appointments').where({ id: appointmentId }).first('status');
  return row?.status;
}

describe('holding and confirming', () => {
  it('confirms a hold with a booking reference and a manage-link token', async () => {
    const business = await createTestBusiness(db);
    const booking = await book(business, '10:00');

    expect(booking.refCode).toMatch(/^[A-Z0-9]{3}-[A-Z0-9]{3}$/);
    expect(booking.manageToken.length).toBeGreaterThan(30);
    expect(booking.startsAt.toISOString()).toBe(business.at('10:00').toISOString());

    const row = await db('appointments').where({ id: booking.appointmentId }).first();
    expect(row?.status).toBe('confirmed');
    expect(row?.priceMinor).toBe(200000);
    // Only a hash of the token is stored
    expect(row?.manageTokenHash).not.toBe(booking.manageToken);

    const events = await db('appointment_events')
      .where({ appointmentId: booking.appointmentId })
      .orderBy('id')
      .pluck('type');
    expect(events).toEqual(['held', 'confirmed']);
  });

  it('stores phone numbers in international format and reuses the customer', async () => {
    const business = await createTestBusiness(db);
    await book(business, '10:00');
    const hold = await createHold(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      startsAt: business.at('11:00'),
    });
    await confirmHold(db, {
      businessId: business.businessId,
      holdId: hold.holdId,
      customer: { name: 'Ayesha K.', phone: '+92 300 1234567' },
      reminderChannels: [],
    });

    const customers = await db('customers').where({ businessId: business.businessId });
    expect(customers).toHaveLength(1);
    expect(customers[0]?.phone).toBe('+923001234567');
    expect(customers[0]?.name).toBe('Ayesha K.');
  });

  it('rejects an invalid phone number', async () => {
    const business = await createTestBusiness(db);
    const hold = await createHold(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      startsAt: business.at('10:00'),
    });
    await expect(
      confirmHold(db, {
        businessId: business.businessId,
        holdId: hold.holdId,
        customer: { name: 'X', phone: '123' },
        reminderChannels: [],
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'VALIDATION_ERROR' });
  });
});

describe('double-booking', () => {
  it('lets only one of several simultaneous holds on the same slot succeed', async () => {
    const business = await createTestBusiness(db);
    const attempts = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        createHold(db, {
          businessId: business.businessId,
          serviceId: business.serviceId,
          startsAt: business.at('10:00'),
        }),
      ),
    );

    const succeeded = attempts.filter((a) => a.status === 'fulfilled');
    const failed = attempts.filter((a) => a.status === 'rejected');
    expect(succeeded).toHaveLength(1);
    expect(failed).toHaveLength(4);
    for (const attempt of failed) {
      expect((attempt as PromiseRejectedResult).reason.code).toBe('SLOT_TAKEN');
    }
  });

  it('blocks overlapping times, not just identical ones', async () => {
    const business = await createTestBusiness(db);
    await book(business, '10:00'); // 10:00–10:30
    await expect(
      createHold(db, {
        businessId: business.businessId,
        serviceId: business.serviceId,
        startsAt: business.at('10:15'),
      }),
    ).rejects.toMatchObject({ code: 'SLOT_TAKEN' });
    // Back-to-back is fine
    await book(business, '10:30');
  });

  it('confirms a hold only once when confirmed twice at the same moment', async () => {
    const business = await createTestBusiness(db);
    const hold = await createHold(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      startsAt: business.at('10:00'),
    });
    function confirm() {
      return confirmHold(db, {
        businessId: business.businessId,
        holdId: hold.holdId,
        customer,
        reminderChannels: [],
      });
    }
    const results = await Promise.allSettled([confirm(), confirm()]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(rejected.reason.code).toBe('INVALID_STATUS_CHANGE');
  });
});

describe('slot rules', () => {
  it('refuses times outside opening hours, off the 15-minute grid, or in the past', async () => {
    const business = await createTestBusiness(db);
    for (const startsAt of [
      business.at('08:00'),
      business.at('10:07'),
      new Date(Date.now() - 60_000),
    ]) {
      await expect(
        createHold(db, {
          businessId: business.businessId,
          serviceId: business.serviceId,
          startsAt,
        }),
      ).rejects.toMatchObject({ code: 'SLOT_UNAVAILABLE' });
    }
  });

  it('shows booked times as unavailable and hides time off', async () => {
    const business = await createTestBusiness(db);
    await book(business, '10:00');
    await db('time_off').insert({
      businessId: business.businessId,
      startsAt: business.at('14:00'),
      endsAt: business.at('17:00'),
      reason: 'Staff training',
    });

    const { days } = await getSlots(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      fromDate: business.date,
      days: 1,
    });
    const slots = days[0]?.slots ?? [];
    function slotAt(time: string) {
      return slots.find((s) => s.startsAt.getTime() === business.at(time).getTime());
    }

    expect(slotAt('10:00')?.isAvailable).toBe(false);
    expect(slotAt('10:30')?.isAvailable).toBe(true);
    expect(slotAt('14:00')).toBe(undefined);
    expect(slots.at(-1)?.startsAt.toISOString()).toBe(business.at('13:30').toISOString());
  });
});

describe('expired holds', () => {
  it('refuses to confirm an expired hold, and frees its slot', async () => {
    const business = await createTestBusiness(db);
    const hold = await createHold(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      startsAt: business.at('10:00'),
    });
    await db('appointments')
      .where({ id: hold.holdId })
      .update({ holdExpiresAt: new Date(Date.now() - 1000) });

    await expect(
      confirmHold(db, {
        businessId: business.businessId,
        holdId: hold.holdId,
        customer,
        reminderChannels: [],
      }),
    ).rejects.toMatchObject({ code: 'HOLD_EXPIRED' });

    // Someone else can now take the same time
    const booking = await book(business, '10:00');
    expect(await statusOf(booking.appointmentId)).toBe('confirmed');
    expect(await statusOf(hold.holdId)).toBe('expired');
  });

  it('the expiry job marks run-out holds as expired', async () => {
    const business = await createTestBusiness(db);
    const hold = await createHold(db, {
      businessId: business.businessId,
      serviceId: business.serviceId,
      startsAt: business.at('10:00'),
    });
    const later = new Date(Date.now() + 11 * 60_000);
    const expired = await expireStaleHolds(db, later);
    expect(expired.map((h) => h.id)).toContain(hold.holdId);
    expect(await statusOf(hold.holdId)).toBe('expired');
  });
});

describe('changing appointments', () => {
  it('cancelling frees the slot and is final', async () => {
    const business = await createTestBusiness(db);
    const booking = await book(business, '10:00');
    await cancelAppointment(db, {
      businessId: business.businessId,
      appointmentId: booking.appointmentId,
      changedBy: owner,
      reason: 'Doctor unavailable',
    });
    expect(await statusOf(booking.appointmentId)).toBe('cancelled');

    await book(business, '10:00');
    await expect(
      changeAppointmentStatus(db, {
        businessId: business.businessId,
        appointmentId: booking.appointmentId,
        status: 'completed',
        changedBy: owner,
      }),
    ).rejects.toMatchObject({ code: 'INVALID_STATUS_CHANGE' });
  });

  it('allows correcting completed to no-show, once the appointment has started', async () => {
    const business = await createTestBusiness(db);
    const booking = await book(business, '10:00');
    function change(status: 'completed' | 'no_show', now: Date) {
      return changeAppointmentStatus(db, {
        businessId: business.businessId,
        appointmentId: booking.appointmentId,
        status,
        changedBy: owner,
        now,
      });
    }

    await expect(change('completed', business.at('09:55'))).rejects.toMatchObject({
      code: 'INVALID_STATUS_CHANGE',
    });
    await change('completed', business.at('10:30'));
    await change('no_show', business.at('10:31'));
    expect(await statusOf(booking.appointmentId)).toBe('no_show');
  });

  it('reschedules to a free slot and refuses a taken one', async () => {
    const business = await createTestBusiness(db);
    const first = await book(business, '10:00');
    await book(business, '12:00');

    await expect(
      rescheduleAppointment(db, {
        businessId: business.businessId,
        appointmentId: first.appointmentId,
        startsAt: business.at('12:00'),
        changedBy: owner,
      }),
    ).rejects.toMatchObject({ code: 'SLOT_TAKEN' });

    // Moving within its own time (10:00 → 10:15 overlaps itself) is allowed
    const moved = await rescheduleAppointment(db, {
      businessId: business.businessId,
      appointmentId: first.appointmentId,
      startsAt: business.at('10:15'),
      changedBy: owner,
    });
    expect(moved.startsAt.toISOString()).toBe(business.at('10:15').toISOString());

    // The appointment now runs 10:15–10:45, so 10:45 is free and 10:30 isn't
    await book(business, '10:45');
    await expect(
      createHold(db, {
        businessId: business.businessId,
        serviceId: business.serviceId,
        startsAt: business.at('10:30'),
      }),
    ).rejects.toMatchObject({ code: 'SLOT_TAKEN' });
  });
});

describe('tenant isolation', () => {
  it("can't confirm, change or book with another business's records", async () => {
    const mine = await createTestBusiness(db);
    const theirs = await createTestBusiness(db);
    const hold = await createHold(db, {
      businessId: mine.businessId,
      serviceId: mine.serviceId,
      startsAt: mine.at('10:00'),
    });

    await expect(
      confirmHold(db, {
        businessId: theirs.businessId,
        holdId: hold.holdId,
        customer,
        reminderChannels: [],
      }),
    ).rejects.toMatchObject({ statusCode: 404 });

    await expect(
      createHold(db, {
        businessId: theirs.businessId,
        serviceId: mine.serviceId,
        startsAt: theirs.at('10:00'),
      }),
    ).rejects.toMatchObject({ statusCode: 404 });

    await expect(
      cancelAppointment(db, {
        businessId: theirs.businessId,
        appointmentId: hold.holdId,
        changedBy: owner,
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });

  it("one business's bookings don't block another business's slots", async () => {
    const a = await createTestBusiness(db);
    const b = await createTestBusiness(db);
    await book(a, '10:00');
    const booking = await book(b, '10:00');
    expect(await statusOf(booking.appointmentId)).toBe('confirmed');
  });
});

import { afterAll, describe, expect, it } from 'vitest';
import {
  businessProfile,
  openingHoursResponse,
  ownerService,
  slotsResponse,
  timeOffResponse,
  type OpeningHoursDay,
} from '@appt/shared';
import { env } from '../../src/env.js';
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db/knex.js';
import { confirmHold, createHold } from '../../src/modules/bookings/bookings.service.js';
import { createFeatureService } from '../../src/modules/features/features.service.js';
import { hashPassword } from '../../src/utils/passwords.js';
import { isoWeekday } from '../../src/utils/time.js';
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

type Server = Awaited<ReturnType<typeof buildApp>>;

/** A test business, its owner logged in, and a request helper that sends their cookie. */
async function loggedInOwner(existing?: TestBusiness) {
  const business = existing ?? (await createTestBusiness(db));
  const owner = await createTestOwner(db, business);
  const server = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });
  const login = await server.inject({
    method: 'POST',
    url: '/auth/login',
    payload: { email: owner.email, password: owner.password },
  });
  const cookie = String(login.headers['set-cookie']).split(';')[0] ?? '';
  function request(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) {
    return server.inject({ method, url, payload, headers: { cookie } });
  }
  return { business, server, request };
}

/** A confirmed booking at a local time on the test business's date. */
async function book(business: TestBusiness, time: string) {
  const hold = await createHold(db, {
    businessId: business.businessId,
    serviceId: business.serviceId,
    startsAt: business.at(time),
  });
  return confirmHold(db, {
    businessId: business.businessId,
    holdId: hold.holdId,
    customer: { name: 'Ayesha Khan', phone: '03001234567' },
    reminderChannels: [],
  });
}

async function publicSlots(server: Server, business: TestBusiness) {
  const res = await server.inject({
    url: `/public/b/${business.slug}/slots?serviceId=${business.serviceId}&from=${business.date}&days=1`,
  });
  return slotsResponse.parse(res.json()).days[0];
}

function week(intervals: OpeningHoursDay['intervals']): OpeningHoursDay[] {
  return [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, intervals }));
}

describe('access', () => {
  it('needs a login for every setup route', async () => {
    const server = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });
    for (const url of ['/business', '/services', '/opening-hours', '/time-off']) {
      const res = await server.inject({ url });
      expect(res.statusCode).toBe(401);
      expect(res.json().error.code).toBe('UNAUTHORIZED');
    }
  });

  it('refuses a platform admin, who has no business', async () => {
    const email = `admin-${Date.now()}@platform.test`;
    const [admin] = await db('users')
      .insert({
        email,
        name: 'Admin',
        passwordHash: await hashPassword('admin-pass'),
        role: 'platform_admin',
      })
      .returning('id');
    try {
      const server = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });
      const login = await server.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email, password: 'admin-pass' },
      });
      const cookie = String(login.headers['set-cookie']).split(';')[0] ?? '';
      const res = await server.inject({ url: '/business', headers: { cookie } });
      expect(res.statusCode).toBe(403);
      expect(res.json().error.code).toBe('FORBIDDEN');
    } finally {
      await db('users').where({ id: admin?.id }).delete();
    }
  });

  it("can't touch another business's services or days off", async () => {
    const a = await loggedInOwner();
    const b = await loggedInOwner();
    const timeOff = await b.request('POST', '/time-off', {
      startDate: b.business.date,
      endDate: b.business.date,
    });
    const timeOffId = timeOffResponse.parse(timeOff.json()).timeOff.id;

    const edit = await a.request('PUT', `/services/${b.business.serviceId}`, {
      name: 'Hijacked',
      durationMinutes: 30,
      priceMinor: 0,
    });
    expect(edit.statusCode).toBe(404);
    expect((await a.request('DELETE', `/services/${b.business.serviceId}`)).statusCode).toBe(404);
    expect((await a.request('DELETE', `/time-off/${timeOffId}`)).statusCode).toBe(404);
    expect((await a.request('GET', '/services')).json()).toHaveLength(1); // only its own
  });
});

describe('business details', () => {
  it('saves the details, and the booking link moves to the new slug at once', async () => {
    const { business, server, request } = await loggedInOwner();
    const profile = businessProfile.parse((await request('GET', '/business')).json());
    expect(profile.slug).toBe(business.slug);

    const newSlug = `${business.slug}-new`;
    const res = await request('PUT', '/business', {
      name: '  City Clinic ',
      slug: newSlug.toUpperCase(),
      timezone: 'Asia/Karachi',
      address: 'Shop 4, Main Road',
      phone: '',
    });
    expect(res.statusCode).toBe(200);
    expect(businessProfile.parse(res.json())).toMatchObject({
      name: 'City Clinic',
      slug: newSlug,
      address: 'Shop 4, Main Road',
      phone: null,
    });

    const page = await server.inject({ url: `/public/b/${newSlug}` });
    expect(page.json().business.name).toBe('City Clinic');
    expect((await server.inject({ url: `/public/b/${business.slug}` })).statusCode).toBe(404);
  });

  it('refuses a slug that is taken, malformed, or an unknown time zone', async () => {
    const other = await createTestBusiness(db);
    const { request } = await loggedInOwner();
    const base = { name: 'X', timezone: 'Asia/Karachi' };

    const taken = await request('PUT', '/business', { ...base, slug: other.slug });
    expect(taken.statusCode).toBe(409);
    expect(taken.json().error.code).toBe('CONFLICT');
    for (const body of [
      { ...base, slug: 'city clinic!' },
      { ...base, slug: 'ok-slug', timezone: 'Mars/Base' },
    ]) {
      expect((await request('PUT', '/business', body)).statusCode).toBe(400);
    }
  });

  it('accepts a logo only with custom branding', async () => {
    const { business, request } = await loggedInOwner();
    const base = { name: 'X', slug: business.slug, timezone: 'Asia/Karachi' };
    const logoUrl = 'https://example.pk/logo.png';

    // All features start on
    expect((await request('PUT', '/business', { ...base, logoUrl })).json().logoUrl).toBe(logoUrl);
    expect(
      (await request('PUT', '/business', { ...base, logoUrl: 'http://example.pk/a.png' }))
        .statusCode,
    ).toBe(400);

    await features.setFeature({
      businessId: business.businessId,
      featureKey: 'branding.custom',
      enabled: false,
      changedBy: { via: 'test' },
    });
    const refused = await request('PUT', '/business', {
      ...base,
      logoUrl: 'https://example.pk/b.png',
    });
    expect(refused.statusCode).toBe(403);
    expect(refused.json().error.code).toBe('FEATURE_DISABLED');

    // Saving other details without touching the logo still works
    const kept = await request('PUT', '/business', { ...base, name: 'Renamed' });
    expect(kept.statusCode).toBe(200);
    expect(kept.json().logoUrl).toBe(logoUrl);
  });
});

describe('services', () => {
  it('adds, edits and lists services; inactive ones are hidden from customers', async () => {
    const { business, server, request } = await loggedInOwner();
    const created = await request('POST', '/services', {
      name: 'Haircut',
      description: '',
      durationMinutes: 45,
      priceMinor: 150000,
    });
    expect(created.statusCode).toBe(201);
    const service = ownerService.parse(created.json());
    expect(service).toMatchObject({ description: null, isActive: true, sortOrder: 1 });

    const edited = await request('PUT', `/services/${service.id}`, {
      name: 'Haircut & wash',
      durationMinutes: 60,
      priceMinor: 180000,
      isActive: false,
    });
    expect(ownerService.parse(edited.json())).toMatchObject({
      name: 'Haircut & wash',
      isActive: false,
    });

    const list = (await request('GET', '/services')).json() as { name: string }[];
    expect(list.map((s) => s.name)).toEqual(['Consultation', 'Haircut & wash']);
    const page = await server.inject({ url: `/public/b/${business.slug}` });
    expect(page.json().services.map((s: { name: string }) => s.name)).toEqual(['Consultation']);
  });

  it('checks duration steps and price', async () => {
    const { request } = await loggedInOwner();
    for (const body of [
      { name: 'X', durationMinutes: 42, priceMinor: 0 },
      { name: 'X', durationMinutes: 0, priceMinor: 0 },
      { name: 'X', durationMinutes: 30, priceMinor: -1 },
      { name: ' ', durationMinutes: 30, priceMinor: 0 },
    ]) {
      expect((await request('POST', '/services', body)).statusCode).toBe(400);
    }
  });

  it('deletes a service never booked, and archives one with bookings', async () => {
    const { business, request } = await loggedInOwner();
    const extra = ownerService.parse(
      (
        await request('POST', '/services', { name: 'Extra', durationMinutes: 30, priceMinor: 0 })
      ).json(),
    );
    expect((await request('DELETE', `/services/${extra.id}`)).json()).toEqual({
      outcome: 'deleted',
    });

    const booking = await book(business, '10:00');
    expect((await request('DELETE', `/services/${business.serviceId}`)).json()).toEqual({
      outcome: 'archived',
    });
    const archived = await db('services').where({ id: business.serviceId }).first();
    expect(archived?.isActive).toBe(false);
    const appointment = await db('appointments').where({ refCode: booking.refCode }).first();
    expect(appointment?.status).toBe('confirmed');
  });
});

describe('opening hours', () => {
  it('saves the week as one unit, and customers see the new times', async () => {
    const { business, server, request } = await loggedInOwner();
    const res = await request('PUT', '/opening-hours', {
      days: week([
        { opensAt: '14:00', closesAt: '18:00' },
        { opensAt: '09:00', closesAt: '13:00' },
      ]),
    });
    expect(res.statusCode).toBe(200);
    const saved = openingHoursResponse.parse(res.json());
    expect(saved.days[0]?.intervals).toEqual([
      { opensAt: '09:00', closesAt: '13:00' },
      { opensAt: '14:00', closesAt: '18:00' },
    ]);

    const day = await publicSlots(server, business);
    const starts = day?.slots.map((slot) => slot.startsAt) ?? [];
    expect(starts).toContain(business.at('12:30').toISOString());
    expect(starts).not.toContain(business.at('13:00').toISOString()); // lunch break
    expect(starts).toContain(business.at('14:00').toISOString());
  });

  it('allows closing at midnight, and closed days', async () => {
    const { request } = await loggedInOwner();
    const days = week([{ opensAt: '18:00', closesAt: '24:00' }]);
    days[6] = { weekday: 7, intervals: [] };
    const res = openingHoursResponse.parse(
      (await request('PUT', '/opening-hours', { days })).json(),
    );
    expect(res.days[0]?.intervals).toEqual([{ opensAt: '18:00', closesAt: '24:00' }]);
    expect(res.days[6]?.intervals).toEqual([]);
  });

  it('refuses overlapping times, closing before opening, and an incomplete week', async () => {
    const { request } = await loggedInOwner();
    for (const days of [
      week([
        { opensAt: '09:00', closesAt: '13:00' },
        { opensAt: '12:00', closesAt: '18:00' },
      ]),
      week([{ opensAt: '18:00', closesAt: '09:00' }]),
      week([{ opensAt: '9:00', closesAt: '17:00' }]),
      week([]).slice(0, 6),
    ]) {
      const res = await request('PUT', '/opening-hours', { days });
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('keeps bookings that no longer fit, and lists them for the owner', async () => {
    const { business, request } = await loggedInOwner();
    const booking = await book(business, '10:00');
    const weekday = isoWeekday(business.date);

    // Close that weekday entirely
    const days = week([{ opensAt: '09:00', closesAt: '17:00' }]).map((day) =>
      day.weekday === weekday ? { weekday, intervals: [] } : day,
    );
    const res = openingHoursResponse.parse(
      (await request('PUT', '/opening-hours', { days })).json(),
    );
    expect(res.conflicts).toHaveLength(1);
    expect(res.conflicts[0]).toMatchObject({
      refCode: booking.refCode,
      customerName: 'Ayesha Khan',
      serviceName: 'Consultation',
      startsAt: business.at('10:00').toISOString(),
    });
    expect((await db('appointments').where({ refCode: booking.refCode }).first())?.status).toBe(
      'confirmed',
    );

    // Opening again until 10:15 still doesn't fit a 10:00–10:30 booking; until 10:30 does
    const partly = week([{ opensAt: '09:00', closesAt: '10:15' }]);
    expect(
      openingHoursResponse.parse((await request('PUT', '/opening-hours', { days: partly })).json())
        .conflicts,
    ).toHaveLength(1);
    const enough = week([{ opensAt: '09:00', closesAt: '10:30' }]);
    expect(
      openingHoursResponse.parse((await request('PUT', '/opening-hours', { days: enough })).json())
        .conflicts,
    ).toHaveLength(0);
  });
});

describe('days off', () => {
  it('closes whole days, lists bookings inside them, and reopens when deleted', async () => {
    const { business, server, request } = await loggedInOwner();
    const booking = await book(business, '11:00');

    const created = await request('POST', '/time-off', {
      startDate: business.date,
      endDate: business.date,
      reason: 'Eid holiday',
    });
    expect(created.statusCode).toBe(201);
    const { timeOff, conflicts } = timeOffResponse.parse(created.json());
    expect(timeOff).toMatchObject({
      startDate: business.date,
      endDate: business.date,
      reason: 'Eid holiday',
    });
    expect(conflicts.map((c) => c.refCode)).toEqual([booking.refCode]);
    expect((await publicSlots(server, business))?.slots).toEqual([]);

    const list = (await request('GET', '/time-off')).json() as { id: string }[];
    expect(list.map((t) => t.id)).toEqual([timeOff.id]);

    expect((await request('DELETE', `/time-off/${timeOff.id}`)).statusCode).toBe(204);
    expect((await request('GET', '/time-off')).json()).toEqual([]);
    expect((await publicSlots(server, business))?.slots.length).toBeGreaterThan(0);
  });

  it('refuses a last day before the first', async () => {
    const { business, request } = await loggedInOwner();
    const res = await request('POST', '/time-off', {
      startDate: business.date,
      endDate: '2020-01-01',
    });
    expect(res.statusCode).toBe(400);
  });
});

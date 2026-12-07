/**
 * Smoke test of a running API: walks every route over HTTP, as the booking app
 * and the dashboard do, on the demo business. Use it after starting the API
 * locally, or on the demo server after a deploy:
 *
 *   npm run smoke                                   (http://localhost:4000)
 *   npm run smoke -- https://api.157-180-29-99.sslip.io
 *   demo exec api npm run smoke -- http://localhost:4000   (on the server)
 *
 * It books, moves and cancels a few test appointments ("Smoke Test"), adds and
 * removes a test service and a day off a year ahead, and saves the settings it
 * read back unchanged. Needs the demo business (npm run db:seed). Exits with 1
 * if any step fails.
 */
import { z } from 'zod';
import {
  appointmentDetail,
  appointmentsResponse,
  bookingPageResponse,
  confirmResponse,
  customerDetail,
  customersResponse,
  deleteServiceResponse,
  healthResponse,
  holdResponse,
  meResponse,
  myBookingResponse,
  openingHoursResponse,
  ownerService,
  ownerSlotsResponse,
  reminderPreview,
  reminderSettings,
  remindersResponse,
  slotsResponse,
  timeOffEntry,
  timeOffResponse,
  businessProfile,
  enabledReminderChannels,
  type PublicSlot,
} from '@appt/shared';
import { env } from '../env.js';

const baseUrl = (process.argv[2] ?? `http://localhost:${env.PORT}`).replace(/\/+$/, '');
const SLUG = 'demo';
const OWNER = { email: 'owner@demo.test', password: env.DEMO_OWNER_PASSWORD };
const CUSTOMER = { name: 'Smoke Test', phone: '0300 0000099' };

type Response = { status: number; body: unknown; cookie: string | null };

let cookie = '';
let failures = 0;

async function call(method: string, path: string, body?: unknown): Promise<Response> {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return {
    status: res.status,
    body: text ? (JSON.parse(text) as unknown) : null,
    cookie: res.headers.get('set-cookie'),
  };
}

/** Calls a route, checks the status, and validates the body with the API's own schema. */
async function expectOk<T>(
  method: string,
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
  status = 200,
): Promise<T> {
  const res = await call(method, path, body);
  if (res.status !== status) {
    throw new Error(
      `${method} ${path}: ${res.status}, expected ${status}: ${JSON.stringify(res.body)}`,
    );
  }
  return schema.parse(res.body);
}

async function expectStatus(method: string, path: string, status: number, body?: unknown) {
  const res = await call(method, path, body);
  if (res.status !== status) {
    throw new Error(`${method} ${path}: ${res.status}, expected ${status}`);
  }
}

async function step<T>(name: string, run: () => Promise<T>): Promise<T> {
  try {
    const result = await run();
    console.log(`  ✓ ${name}`);
    return result;
  } catch (err) {
    failures++;
    console.log(`  ✗ ${name}\n      ${err instanceof Error ? err.message : String(err)}`);
    throw err;
  }
}

/** Free slots at least 3 hours ahead, so the customer may still change them (2-hour cut-off). */
function laterFreeSlots(days: { slots: PublicSlot[] }[]): PublicSlot[] {
  const earliest = Date.now() + 3 * 3_600_000;
  return days
    .flatMap((day) => day.slots)
    .filter((slot) => slot.isAvailable && new Date(slot.startsAt).getTime() >= earliest);
}

async function customerSide() {
  console.log('Booking app');
  await step('health check', async () => {
    const health = await expectOk('GET', '/health', healthResponse);
    if (health.database !== 'ok') throw new Error(`database is ${health.database}`);
  });
  const page = await step('booking page', () =>
    expectOk('GET', `/public/b/${SLUG}`, bookingPageResponse),
  );
  const service = page.services[0];
  if (!service) throw new Error('The demo business has no services (npm run db:seed)');
  const channels = enabledReminderChannels(page.features).filter((c) => c !== 'voice');

  const slots = await step('free times', async () => {
    const res = await expectOk(
      'GET',
      `/public/b/${SLUG}/slots?serviceId=${service.id}&days=7`,
      slotsResponse,
    );
    const free = laterFreeSlots(res.days);
    if (free.length < 4) throw new Error(`only ${free.length} free times this week`);
    return free;
  });
  await step('hold a time and let it go', async () => {
    const hold = await expectOk(
      'POST',
      `/public/b/${SLUG}/holds`,
      holdResponse,
      {
        serviceId: service.id,
        startsAt: slots[0]!.startsAt,
      },
      201,
    );
    await expectStatus('DELETE', `/public/b/${SLUG}/holds/${hold.holdId}`, 204);
  });
  const booking = await step('book (hold, then confirm in Urdu)', async () => {
    const hold = await expectOk(
      'POST',
      `/public/b/${SLUG}/holds`,
      holdResponse,
      {
        serviceId: service.id,
        startsAt: slots[0]!.startsAt,
      },
      201,
    );
    return expectOk('POST', `/public/b/${SLUG}/holds/${hold.holdId}/confirm`, confirmResponse, {
      ...CUSTOMER,
      reminderChannels: channels,
      language: 'ur',
    });
  });

  const link = `/public/bookings/${encodeURIComponent(booking.refCode)}`;
  const token = `token=${encodeURIComponent(booking.manageToken)}`;
  await step('open the manage link', () => expectOk('GET', `${link}?${token}`, myBookingResponse));
  await step('a wrong link finds nothing', () => expectStatus('GET', `${link}?token=wrong`, 404));
  await step('free times to move to', () =>
    expectOk('GET', `${link}/slots?${token}&days=7`, slotsResponse),
  );
  await step('move it', async () => {
    const moved = await expectOk('POST', `${link}/reschedule?${token}`, myBookingResponse, {
      startsAt: slots[1]!.startsAt,
    });
    if (moved.booking.startsAt !== slots[1]!.startsAt) throw new Error('time did not change');
  });
  await step('cancel it', async () => {
    const cancelled = await expectOk('POST', `${link}/cancel?${token}`, myBookingResponse);
    if (cancelled.booking.status !== 'cancelled') throw new Error(cancelled.booking.status);
  });
  return { service, slots, channels };
}

async function setupPages() {
  console.log('Dashboard: log in and setup');
  await step('a wrong password is refused', () =>
    expectStatus('POST', '/auth/login', 401, { ...OWNER, password: 'wrong-password' }),
  );
  await step('log in', async () => {
    const res = await call('POST', '/auth/login', OWNER);
    if (res.status !== 200 || !res.cookie)
      throw new Error(`${res.status}: ${JSON.stringify(res.body)}`);
    cookie = res.cookie.split(';')[0] ?? '';
    meResponse.parse(res.body);
  });
  await step('who am I', () => expectOk('GET', '/auth/me', meResponse));
  await step('business details (read, save unchanged)', async () => {
    const business = await expectOk('GET', '/business', businessProfile);
    const { id: _id, ...details } = business;
    await expectOk('PUT', '/business', businessProfile, details);
  });
  await step('services (list, add, change, remove)', async () => {
    await expectOk('GET', '/services', z.array(ownerService));
    const added = await expectOk(
      'POST',
      '/services',
      ownerService,
      {
        name: 'Smoke test service',
        durationMinutes: 15,
        priceMinor: 0,
        isActive: false,
      },
      201,
    );
    await expectOk('PUT', `/services/${added.id}`, ownerService, {
      name: 'Smoke test service (renamed)',
      durationMinutes: 20,
      priceMinor: 0,
      isActive: false,
    });
    await expectOk('DELETE', `/services/${added.id}`, deleteServiceResponse);
  });
  await step('opening hours (read, save unchanged)', async () => {
    const hours = await expectOk('GET', '/opening-hours', openingHoursResponse);
    await expectOk('PUT', '/opening-hours', openingHoursResponse, { days: hours.days });
  });
  await step('days off (list, add a year ahead, remove)', async () => {
    await expectOk('GET', '/time-off', z.array(timeOffEntry));
    const day = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
    const added = await expectOk(
      'POST',
      '/time-off',
      timeOffResponse,
      {
        startDate: day,
        endDate: day,
        reason: 'Smoke test',
      },
      201,
    );
    await expectStatus('DELETE', `/time-off/${added.timeOff.id}`, 204);
  });
}

async function appointmentsAndReminders(customer: Awaited<ReturnType<typeof customerSide>>) {
  console.log('Dashboard: appointments and reminders');
  const { service, slots, channels } = customer;
  const date = slots[2]!.startsAt.slice(0, 10);

  await step('free times for the owner', () =>
    expectOk('GET', `/slots?serviceId=${service.id}&date=${date}`, ownerSlotsResponse),
  );
  const booked = await step('book by phone', () =>
    expectOk(
      'POST',
      '/appointments',
      appointmentDetail,
      {
        serviceId: service.id,
        startsAt: slots[2]!.startsAt,
        ...CUSTOMER,
        reminderChannels: channels.slice(0, 1),
      },
      201,
    ),
  );
  await step('the day’s appointments', () =>
    expectOk('GET', `/appointments?date=${date}`, appointmentsResponse),
  );
  await step('one appointment with its history', () =>
    expectOk('GET', `/appointments/${booked.id}`, appointmentDetail),
  );
  await step('move it', () =>
    expectOk('POST', `/appointments/${booked.id}/reschedule`, appointmentDetail, {
      startsAt: slots[3]!.startsAt,
    }),
  );
  await step('cancel it', () =>
    expectOk('PATCH', `/appointments/${booked.id}`, appointmentDetail, {
      status: 'cancelled',
      reason: 'Smoke test',
    }),
  );
  await step('find the customer', async () => {
    const found = await expectOk('GET', '/customers?search=Smoke', customersResponse);
    const first = found.customers[0];
    if (!first) throw new Error('not found');
    await expectOk('GET', `/customers/${first.id}`, customerDetail);
  });
  await step('reminder settings (read, save unchanged)', async () => {
    const settings = await expectOk('GET', '/reminder-settings', reminderSettings);
    await expectOk('PUT', '/reminder-settings', reminderSettings, {
      channels: settings.channels.filter((c) => c.isOn).map((c) => c.channel),
      sendTime: settings.sendTime,
      messageLanguage: settings.messageLanguage,
    });
    for (const { channel } of settings.channels) {
      for (const language of ['en', 'ur']) {
        await expectOk(
          'GET',
          `/reminder-settings/preview?channel=${channel}&language=${language}`,
          reminderPreview,
        );
      }
    }
  });
  await step('tomorrow’s reminders, and another day’s', async () => {
    await expectOk('GET', '/reminders', remindersResponse);
    await expectOk('GET', `/reminders?date=${date}`, remindersResponse);
    await expectStatus('POST', '/reminders/00000000-0000-4000-8000-000000000000/retry', 404);
  });
  await step('log out', async () => {
    await expectStatus('POST', '/auth/logout', 204);
    await expectStatus('GET', '/auth/me', 401);
  });
}

console.log(`Smoke test of ${baseUrl}\n`);
try {
  const customer = await customerSide();
  await setupPages();
  await appointmentsAndReminders(customer);
} catch {
  // The failed step was reported; later steps depend on it.
}
console.log(failures === 0 ? '\nAll steps passed.' : `\n${failures} step(s) failed.`);
process.exitCode = failures === 0 ? 0 : 1;

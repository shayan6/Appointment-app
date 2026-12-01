/**
 * Demo data for local development: `npm run db:seed`.
 *
 * Creates the "demo" business with services, opening hours (with a lunch break),
 * an owner login and a few bookings, so both apps have something real to show:
 *   booking app  http://localhost:3000/b/demo
 *   dashboard    owner@demo.test / demo-password  (login arrives in phase D1)
 *
 * All features are on (the default). Try switching one off:
 *   npm run features -- off demo reminders.voice
 *
 * Safe to run repeatedly: it deletes the demo business and creates it again.
 * Never run it against production.
 */
import { env } from '../env.js';
import { hashPassword } from '../utils/passwords.js';
import { addDays, localDateOf } from '../utils/time.js';
import { confirmHold, createHold } from '../modules/bookings/bookings.service.js';
import { getSlots } from '../modules/slots/slots.service.js';
import { createDb } from './knex.js';

const DEMO_SLUG = 'demo';
const DEMO_TIMEZONE = 'Asia/Karachi';
const OWNER_EMAIL = 'owner@demo.test';
const OWNER_PASSWORD = env.DEMO_OWNER_PASSWORD;

const services = [
  {
    name: 'Doctor consultation',
    description: 'General check-up with a doctor.',
    durationMinutes: 20,
    priceMinor: 250000,
  },
  {
    name: 'Gym session',
    description: 'One-hour training session with a coach.',
    durationMinutes: 60,
    priceMinor: 150000,
  },
  { name: 'Haircut', description: null, durationMinutes: 45, priceMinor: 120000 },
  {
    name: 'Hair colouring',
    description: 'Includes wash and blow-dry.',
    durationMinutes: 90,
    priceMinor: 600000,
  },
];

// Monday–Friday 09:00–13:00 and 14:00–18:00 (lunch break), Saturday 10:00–16:00, Sunday closed.
const weekdays = [1, 2, 3, 4, 5];
const openingHours = [
  ...weekdays.flatMap((weekday) => [
    { weekday, opensAt: '09:00', closesAt: '13:00' },
    { weekday, opensAt: '14:00', closesAt: '18:00' },
  ]),
  { weekday: 6, opensAt: '10:00', closesAt: '16:00' },
];

const customers = [
  { name: 'Ayesha Khan', phone: '0300 1234567' },
  { name: 'Bilal Ahmed', phone: '0321 7654321' },
  { name: 'Sana Malik', phone: '0333 5551234' },
];

const db = createDb(env.DATABASE_URL);

try {
  // A real server never gets demo data; a demo server opts in (see docs/DEPLOY_DEMO.md).
  if (env.NODE_ENV === 'production' && env.DEMO_SEED_ALLOWED !== 'yes') {
    throw new Error(
      'Refusing to seed demo data in production (set DEMO_SEED_ALLOWED=yes on a demo server)',
    );
  }

  // Start clean: deleting the business removes everything that belongs to it.
  // Also the demo owner's business if it was renamed in the dashboard (its slug changed).
  const demoOwner = await db('users').where({ email: OWNER_EMAIL }).first('businessId');
  await db('businesses').where({ slug: DEMO_SLUG }).delete();
  if (demoOwner?.businessId) await db('businesses').where({ id: demoOwner.businessId }).delete();

  const [business] = await db('businesses')
    .insert({
      slug: DEMO_SLUG,
      name: 'Demo Health & Beauty',
      address: 'Shop 12, Main Boulevard, Gulberg, Lahore',
      phone: '+923001234567',
      timezone: DEMO_TIMEZONE,
    })
    .returning('id');
  if (!business) throw new Error('Could not create the demo business');

  const serviceIds = await db('services')
    .insert(
      services.map((service, index) => ({ ...service, businessId: business.id, sortOrder: index })),
    )
    .returning('id');
  await db('opening_hours').insert(
    openingHours.map((hours) => ({ ...hours, businessId: business.id })),
  );
  await db('users').insert({
    businessId: business.id,
    email: OWNER_EMAIL,
    name: 'Demo Owner',
    passwordHash: await hashPassword(OWNER_PASSWORD),
    role: 'owner',
  });

  // A few bookings on the next open day, made through the real booking service.
  const firstServiceId = serviceIds[0]?.id;
  if (!firstServiceId) throw new Error('No demo services');
  const { days } = await getSlots(db, {
    businessId: business.id,
    serviceId: firstServiceId,
    fromDate: addDays(localDateOf(new Date(), DEMO_TIMEZONE), 1),
    days: 7,
  });
  const openDay = days.find((day) => day.slots.length >= 6);
  const bookedTimes = openDay ? [openDay.slots[0], openDay.slots[2], openDay.slots[5]] : [];

  for (const [index, slot] of bookedTimes.entries()) {
    const customer = customers[index];
    if (!slot || !customer) continue;
    const hold = await createHold(db, {
      businessId: business.id,
      serviceId: firstServiceId,
      startsAt: slot.startsAt,
    });
    await confirmHold(db, {
      businessId: business.id,
      holdId: hold.holdId,
      customer,
      reminderChannels: ['whatsapp'],
      // One customer who reads Urdu, to show both languages in the dashboard and messages.
      language: index === 1 ? 'ur' : 'en',
    });
  }

  console.log(
    `Seeded "${DEMO_SLUG}": ${services.length} services, opening hours, ${bookedTimes.length} bookings${openDay ? ` on ${openDay.date}` : ''}.`,
  );
  console.log(`Owner login: ${OWNER_EMAIL} (password: DEMO_OWNER_PASSWORD, or demo-password)`);
  console.log('Features: all on (try: npm run features -- off demo reminders.voice)');
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await db.destroy();
}

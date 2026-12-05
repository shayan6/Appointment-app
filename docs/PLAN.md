# Implementation plan

Appointment booking and reminders: customers book through a shared link (WhatsApp / QR code), get a reminder one day before (WhatsApp, SMS, automated call in Urdu), and the business manages everything from a dashboard.

**Clients:** the app is sold to several clients. Each client is a **tenant**, which is one business in the `businesses` table. All tenants share one install, and their data is separated by `business_id`. Every client gets the whole system; individual features can be switched off per client with [feature flags](./FEATURE_FLAGS.md) (plain on/off, no plans or tiers).

**Scale:** 500–1000 users across all clients. One API process and one Postgres database handle this comfortably, so there's no Redis, queue, message broker or separate worker.

**Payments:** not built yet. Customers pay at the business. Online payment arrives later as the `payments` feature, which can be switched off for clients who don't use it.

**Standards:** all code follows [CODING_STANDARDS.md](./CODING_STANDARDS.md).

## Architecture

```
booking app (Vite + React) ──┐
                             ├──► API (Fastify + Knex) ──► Postgres
dashboard   (Vite + React) ──┘        │                     (all tenants,
                                      │                      separated by business_id)
                                      ├── feature flags: checked on every flagged route,
                                      │   service and background task
                                      └── built-in timer, every minute:
                                          expire old holds, send due reminders
WhatsApp / SMS / voice providers ──webhooks──► API
```

## Tech stack

| Layer           | Choice                                                                                                                                           |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Repo            | npm workspaces (`apps/*`, `packages/*`), `concurrently` for `npm run dev`                                                                        |
| API             | Node.js 22 + Fastify 5 + TypeScript                                                                                                              |
| Database        | Postgres 17 + Knex 3 (migrations in TypeScript)                                                                                                  |
| Validation      | Zod; shared schemas in `packages/shared`                                                                                                         |
| Booking app     | Vite + React + Tailwind CSS 4, English/Urdu (right-to-left); react-router added in B4                                                            |
| Dashboard       | Vite + React + **Ant Design 6** (`antd`, `@ant-design/icons`), react-router (D1); TanStack Query only if a later screen needs cached server data |
| Owner login     | Email + password (scrypt, built into Node), httpOnly session cookie; sessions table in Postgres                                                  |
| Feature flags   | On/off per business in the database (all on by default) + one feature service in the API, read on every check                                    |
| Background work | A `setInterval` timer inside the API, using `FOR UPDATE SKIP LOCKED` so a second API instance would also be safe                                 |
| Messaging       | WhatsApp Cloud API, an SMS provider, a voice provider; each one a small module with the same `send()` shape                                      |
| Code quality    | Prettier, ESLint (enforces the coding standards), TypeScript strict, CI on every push                                                            |
| Testing         | Vitest                                                                                                                                           |
| Hosting         | One small VM: Docker Compose (Postgres + API), the two apps served as static files by nginx/Caddy                                                |

## Repo layout

```
apps/api/src
  index.ts              starts the server
  app.ts                Fastify setup, error handler, modules
  env.ts                env validation
  db/                   knex.ts, migrations/, migration scripts
  utils/                errors, time zones, phone numbers, passwords, tokens, ref codes
  modules/<feature>/    routes, service, repository, schemas per feature:
                        health, businesses, auth, services, schedule, slots,
                        bookings, features, reminders, messaging
  jobs/                 timer tasks (expire holds, send reminders)
apps/booking/src        customer app: pages/ and components/ (one folder per page in each), hooks/,
                        services/ (API calls), utils/, i18n/
apps/dashboard/src      business app: same layout as the booking app (pages/<page>/, components/<page>/), from D1
apps/*/test, packages/shared/test
                        tests, outside src/ (the API's split into unit/ and integration/)
packages/shared/src     zod schemas, inferred types, error codes, feature keys
docs/                   PLAN.md, CODING_STANDARDS.md, FEATURE_FLAGS.md
```

## Data model

```
businesses          id, slug, name, logo_url, address, phone, timezone, (plan_id in C3)
users               id, business_id NULL, email, name, password_hash, role (owner | platform_admin)
sessions            token_hash, user_id, expires_at, last_seen_at
services            id, business_id, name, description, duration_minutes, price_minor, currency,
                    is_active, sort_order
opening_hours       id, business_id, weekday (1 = Mon … 7 = Sun), opens_at, closes_at
                    (one or more intervals per day; a break is the gap between two)
time_off            id, business_id, starts_at, ends_at, reason
customers           id, business_id, name, phone (+92…), unique per business
appointments        id, business_id, service_id, customer_id, staff_id NULL, during tstzrange,
                    status (held|confirmed|cancelled|completed|no_show|expired), hold_expires_at,
                    ref_code, manage_token_hash, price_minor, currency (snapshot at booking),
                    reminder_channels text[], notes, cancel_reason, confirmed_at, cancelled_at
appointment_events  appointment_id, business_id, type, actor (customer|owner|system),
                    actor_user_id, data, created_at   -- history of every change
reminders           id, appointment_id, business_id, channel, send_at, status, attempts,
                    last_error, provider_message_id, sent_at

-- feature flags (phase C3, details in FEATURE_FLAGS.md)
features            key, description, default_enabled (true)
business_features   business_id, feature_key, enabled, updated_by, updated_at
feature_audit_log   business_id, feature_key, old_value, new_value, changed_by, changed_via, created_at
```

**Double-booking guard:**

```sql
ALTER TABLE appointments ADD CONSTRAINT no_overlap
EXCLUDE USING gist (business_id WITH =, during WITH &&)
WHERE (status IN ('held','confirmed'));
```

Insert error `23P01` becomes HTTP 409 `SLOT_TAKEN`. Before creating a hold, the same transaction marks that business's expired holds as `expired`, so a stale hold never blocks a slot. Money is stored in minor units (paisa): `150000` = Rs 1,500.

**Tenant isolation:** every query on business data filters by `business_id`, taken from the session (dashboard) or the booking link's slug (public), never from the request body. Tests check that one business can't see another's data.

## API

**Public (booking app):**

- `GET  /public/b/:slug`: business, services and customer-facing features
- `GET  /public/b/:slug/slots?serviceId&date`: open times for 7 days
- `POST /public/b/:slug/holds`: hold a slot for 10 minutes
- `DELETE /public/b/:slug/holds/:holdId`: let go of a hold early
- `POST /public/b/:slug/holds/:holdId/confirm`: contact details + reminder channels, returns reference
- `GET  /public/bookings/:ref`, `POST .../cancel`, `POST .../reschedule`

**Dashboard (login cookie):**

- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` (includes the business's enabled features)
- `GET/PUT /business`, CRUD `/services`, `/opening-hours`, `/time-off`
- `GET /appointments?date=`, `PATCH /appointments/:id`, `POST /appointments/:id/reschedule`
- `GET/PUT /reminder-settings`, `GET /reminders?date=tomorrow`

**Platform admin (`platform_admin` role only):**

- `GET /admin/businesses`, `POST /admin/businesses` (onboard a new client)
- `GET /admin/businesses/:id/features`, `PUT /admin/businesses/:id/features/:key` (switch on/off), `DELETE ...` (back to the default)

**Webhooks:** `/webhooks/whatsapp`, `/webhooks/sms`, `/webhooks/voice`

## Phases

The work is split into three parts:

- **Shared core (C):** what both apps need: foundation, standards, database and booking rules, feature flags. Below.
- **Dashboard + API (D):** the business owner's side. Full plan: [PLAN_DASHBOARD.md](./PLAN_DASHBOARD.md).
- **Booking + API (B):** the customer's side, including the messages customers receive. Full plan: [PLAN_BOOKING.md](./PLAN_BOOKING.md).

Each track owns its API endpoints. Both tracks use the same booking service and feature service from the shared core, so rules like double-booking and feature checks are written once.

### Shared core

**C0: Foundation ✅ done**

- npm workspaces, TypeScript, ESLint, Prettier, CI (format, lint, typecheck, migrate + rollback, test, build).
- Docker Compose with Postgres; Knex with a migration runner and the first migration (`btree_gist`).
- Fastify API: `/health`, shared error shape, CORS for both apps, clean shutdown. Booking app and dashboard skeletons.
- **Start the long approvals now:** Meta Business verification + WhatsApp templates, SMS sender ID.

**C1: Coding standards ✅ done**

- [CODING_STANDARDS.md](./CODING_STANDARDS.md), enforced by ESLint where possible; existing code brought in line.
- Every phase in every track follows them.

**C2: Database and booking core ✅ done**

- Migrations: businesses, services, users, sessions, opening hours, time off, customers, appointments, appointment history, reminders. Rules enforced by the database: double-booking (`appointments_no_overlap`), overlapping opening hours, slug format, durations in 5-minute steps, prices ≥ 0, confirmed bookings always have a customer and reference.
- **Slot engine** (`modules/slots/`): opening hours (breaks are gaps between intervals) − time off − bookings and live holds, 15-minute steps, at least 1 hour's notice, correct across time zones and daylight saving. Booked times are returned as unavailable so the booking app can cross them out.
- **Booking service** (`modules/bookings/`): `createHold` (10 minutes), `confirmHold` (customer by phone, reference code, manage-link token stored as a hash), `changeAppointmentStatus` / `cancelAppointment` (allowed transitions only; completed and no-show only once the appointment has started), `rescheduleAppointment`. Every change is recorded in `appointment_events`.
- **Expire-holds timer** (`jobs/`): runs every minute inside the API.
- **Helpers** (`utils/`): time zones (built on `Intl`), reference codes, password hashing (scrypt), tokens, phone numbers (Pakistani formats → `+92…`).
- **Demo seed** (`npm run db:seed`): the `demo` business with services, opening hours with a lunch break, an owner login (`owner@demo.test` / `demo-password`) and three bookings.
- Also done early, for B1: `GET /public/b/:slug` (business + active services).
- **Tests:** 55 passing, including the done-criterion: of 5 simultaneous holds on one slot, exactly 1 succeeds and 4 get `SLOT_TAKEN`. Plus overlapping times, double confirmation, expired holds, status rules, rescheduling, tenant isolation, and daylight-saving edge cases.

**C3: Feature flags ✅ done**

Design and usage: [FEATURE_FLAGS.md](./FEATURE_FLAGS.md).

- **Plain on/off per client, no plans or expiry.** Every client gets the whole system: all features are on by default, and a feature can be switched off (or back on) for one client.
- Schema: `features` (with `default_enabled`), `business_features` (a client's own setting), `feature_audit_log`; the 6 initial features are inserted by the migration.
- `FeatureKeys` and helpers in `packages/shared`.
- Feature service (`app.features`): the client's own setting → the feature's default → off if unknown; read from the database on every check, so a change applies on the next request; fails closed; every change audited; startup warning for keys missing from the database.
- `requireFeature()` route guard (`403 FEATURE_DISABLED`), with `request.business` set by tenant resolution (`resolveBusinessFromSlug` for public routes).
- `GET /public/b/:slug` returns the business's customer-facing features.
- CLI: `npm run features -- list | on | off | reset <slug> [feature]`.
- `FeaturesProvider`, `useFeature()` and `<FeatureGate>` in `@appt/shared/react` for both apps (wired in at B1 and D1).
- Platform-admin API endpoints move to D1/D5, since they need login and the `platform_admin` role.
- **Tests:** 19 new (74 in total), including the done-criterion: switching a feature off for one business in the database changes what the API allows for that business only, on the next request, with no deploy. Also checked on a running server.

### Dashboard + API track ([details](./PLAN_DASHBOARD.md))

| Phase | Scope                                                                       | Weeks |
| ----- | --------------------------------------------------------------------------- | ----- |
| D1 ✅ | Ant Design setup, login, sessions, dashboard shell, client onboarding CLI   | 1     |
| D2 ✅ | Business profile, services, opening hours, days off, booking link + QR      | 1.5   |
| D3 ✅ | Daily schedule, appointment actions, reschedule, manual bookings, customers | 1.5   |
| D4 ✅ | Reminder settings, previews, tomorrow's reminder status                     | 1     |
| D5    | (Later) Platform admin screen for clients and their features                | 1     |

### Booking + API track ([details](./PLAN_BOOKING.md))

| Phase  | Scope                                                       | Weeks |
| ------ | ----------------------------------------------------------- | ----- |
| B1 ✅  | Booking page, services, app shell, English/Urdu             | 1     |
| B2 ✅  | Date and time picker with live free slots                   | 1     |
| B3 ✅  | Contact details, hold, confirm, confirmation with reference | 1.5   |
| B4 ✅  | Manage booking from a link: view, cancel, reschedule        | 1     |
| B5a ✅ | Messaging module, confirmations and change notices          | 1     |
| B5b ✅ | Reminders scheduled and sent the day before                 | 1     |
| B5c    | Webhooks: delivery status and customer replies              | 1     |
| B6     | Urdu voice-call reminders (`reminders.voice`)               | 2     |
| B7     | (Later, after Meta approval) Booking inside a WhatsApp chat | 2     |

### Launch

**L1: Launch (1 week)**

- Rate limits reviewed on all public routes, daily database backups + a restore test, sending hours, privacy policy, deploy to the VM, monitoring of `/health`.

### Recommended order (one developer)

The tracks are independent after C3, so with two developers they run in parallel. Working alone, alternate between them so each step gives something usable:

```
✅ C2 → ✅ C3 → ✅ B1 → ✅ B2 → ✅ B3 → ✅ D1 → ✅ D2 → ✅ D3 → ✅ B4 → ✅ B5a → ✅ B5b → ✅ D4 → B5c → ★ MVP pilot → B6 → L1 → D5
```

| Milestone                | After               | What works                                                                  |
| ------------------------ | ------------------- | --------------------------------------------------------------------------- |
| Customers can book       | B3 (week ~6)        | The demo business takes real bookings through its link                      |
| Owners can run their day | D3 (week ~10)       | Set-up and the daily schedule in the dashboard                              |
| **MVP pilot**            | B5c + D4 (week ~15) | Bookings plus WhatsApp/SMS confirmations and reminders, for one real client |
| Voice reminders          | B6 (week ~17)       | Automated Urdu voice-call reminders                                         |
| Launch                   | L1 (week ~18)       | Live for paying clients                                                     |

Estimates assume part-time work by one developer.

### Later

- **Online payments** (JazzCash, Easypaisa, Safepay) behind the `payments` feature: the booking track's confirm step and the dashboard's payment views. Switched off for clients who don't use it.
- Multiple staff per business (`staff.multiple`), custom branding (`branding.custom`) beyond logo and colour.
- D5 platform admin screen (the CLI covers this until then).
- **Booking inside WhatsApp** (B7, `booking.whatsapp`): customers book in a WhatsApp chat with a WhatsApp Flow, using the same slot engine and booking service. Only once Meta has approved the WhatsApp Business account and B5c is done, since it reuses B5's WhatsApp adapter and webhook.

## Open decision

One calendar per business or several staff members? `appointments.staff_id` is nullable from the start, and multiple staff is planned as the `staff.multiple` feature. For a business with several staff, the exclusion constraint keys on `staff_id` instead of `business_id`.

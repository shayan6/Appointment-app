# Implementation plan

Appointment booking and reminders: customers book through a shared link (WhatsApp / QR code), get a reminder one day before (WhatsApp, SMS, automated call in Urdu), and the business manages everything from a dashboard.

**Clients:** the app is sold to several clients. Each client is a **tenant**, which is one business in the `businesses` table. All tenants share one install, and their data is separated by `business_id`. Each client can have a different set of features, controlled by [feature flags](./FEATURE_FLAGS.md).

**Scale:** 500–1000 users across all clients. One API process and one Postgres database handle this comfortably, so there's no Redis, queue, message broker or separate worker.

**Payments:** not built yet. Customers pay at the business. Online payment arrives later as the `payments` feature, switched on only for the clients who buy it.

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

| Layer                   | Choice                                                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Repo                    | npm workspaces (`apps/*`, `packages/*`), `concurrently` for `npm run dev`                                          |
| API                     | Node.js 22 + Fastify 5 + TypeScript                                                                                |
| Database                | Postgres 17 + Knex 3 (migrations in TypeScript)                                                                    |
| Validation              | Zod; shared schemas in `packages/shared`                                                                           |
| Booking app + dashboard | Vite + React + Tailwind (react-router and TanStack Query added when needed)                                        |
| Owner login             | Email + password (argon2), httpOnly session cookie; sessions table in Postgres                                     |
| Feature flags           | Database tables (features, plans, per-tenant overrides) + one feature service in the API, cached in memory for 60s |
| Background work         | A `setInterval` timer inside the API, using `FOR UPDATE SKIP LOCKED` so a second API instance would also be safe   |
| Messaging               | WhatsApp Cloud API, an SMS provider, a voice provider; each one a small module with the same `send()` shape        |
| Code quality            | Prettier, ESLint (enforces the coding standards), TypeScript strict, CI on every push                              |
| Testing                 | Vitest                                                                                                             |
| Hosting                 | One small VM: Docker Compose (Postgres + API), the two apps served as static files by nginx/Caddy                  |

## Repo layout

```
apps/api/src
  index.ts              starts the server
  app.ts                Fastify setup, error handler, modules
  env.ts                env validation
  db/                   knex.ts, migrations/, migration scripts
  lib/                  errors.ts, time helpers
  modules/<feature>/    routes, service, repository, schemas per feature:
                        health, businesses, auth, services, schedule, slots,
                        bookings, features, reminders, messaging
  jobs/                 timer tasks (expire holds, send reminders)
apps/booking/src        customer app: lib/, hooks/, components/, features/<feature>/
apps/dashboard/src      business app: same layout
packages/shared/src     zod schemas, inferred types, error codes, feature keys
docs/                   PLAN.md, CODING_STANDARDS.md, FEATURE_FLAGS.md
```

## Data model

```
businesses          id, slug, name, logo_url, timezone, plan_id, reminder_settings jsonb
users               id, business_id NULL, email, password_hash, role (owner | platform_admin)
sessions            id, user_id, expires_at
services            id, business_id, name, duration_min, price, active
schedules           business_id, weekday, opens, closes, breaks jsonb
time_off            business_id, starts_at, ends_at, reason
customers           id, business_id, name, phone
appointments        id, ref_code, business_id, staff_id NULL, service_id, customer_id,
                    during tstzrange, status (held|confirmed|cancelled|completed|no_show|expired),
                    hold_expires_at, reminder_channels text[], notes, created_at
reminders           id, appointment_id, channel, send_at, status, attempts, last_error, provider_msg_id

-- feature flags (phase C3, details in FEATURE_FLAGS.md)
features            key, description, default_enabled, archived_at
plans               id, key, name
plan_features       plan_id, feature_key, enabled
business_features   business_id, feature_key, enabled, reason, updated_by, updated_at
feature_audit_log   business_id, plan_id, feature_key, old_value, new_value, changed_by, changed_at
```

**Double-booking guard:**

```sql
ALTER TABLE appointments ADD CONSTRAINT no_overlap
EXCLUDE USING gist (business_id WITH =, during WITH &&)
WHERE (status IN ('held','confirmed'));
```

Insert error `23P01` becomes HTTP 409 `SLOT_TAKEN`. Before creating a hold, the same transaction marks that business's expired holds as `expired`, so a stale hold never blocks a slot.

**Tenant isolation:** every query on business data filters by `business_id`, taken from the session (dashboard) or the booking link's slug (public), never from the request body. Tests check that one business can't see another's data.

## API

**Public (booking app):**

- `GET  /public/b/:slug`: business, services and customer-facing features
- `GET  /public/b/:slug/slots?serviceId&date`: open times for 7 days
- `POST /public/b/:slug/holds`: hold a slot for 10 minutes
- `POST /public/holds/:id/confirm`: contact details + reminder channels, returns reference
- `GET  /public/bookings/:ref`, `POST .../cancel`, `POST .../reschedule`

**Dashboard (login cookie):**

- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` (includes the business's enabled features)
- `GET/PUT /business`, CRUD `/services`, `/schedule`, `/time-off`
- `GET /appointments?date=`, `PATCH /appointments/:id`, `POST /appointments/:id/reschedule`
- `GET/PUT /reminder-settings`, `GET /reminders?date=tomorrow`

**Platform admin (`platform_admin` role only):**

- `GET /admin/businesses`, `POST /admin/businesses` (onboard a new client)
- `GET /admin/businesses/:id/features`, `PUT /admin/businesses/:id/features/:key`, `DELETE ...` (remove override)
- `PUT /admin/businesses/:id/plan`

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

**C2: Database and booking core (weeks 1–2)**

- Migrations for businesses, users, sessions, services, schedules, time off, customers, appointments, reminders.
- **Slot engine** (`modules/slots/`): opening hours − breaks − time off − bookings, split by service duration. Used by both the booking app and the dashboard.
- **Booking service** (`modules/bookings/`): hold, confirm, cancel, reschedule, status changes, appointment history. Double-booking guard (`409 SLOT_TAKEN`), reference codes, expire-holds timer.
- Tenant isolation from the first query.
- **Demo seed** (`npm run db:seed`): a demo business with services, opening hours and an owner login, so both tracks can be built and tested straight away.
- _Done when:_ two simultaneous confirms on one slot give one success and one 409 (test against real Postgres).

**C3: Feature flags (week 3)**

Design: [FEATURE_FLAGS.md](./FEATURE_FLAGS.md).

- Schema: `features`, `plans`, `plan_features`, `business_features`, `feature_audit_log`, `businesses.plan_id`; initial features and Basic / Standard / Premium plans.
- `FeatureKeys` in `packages/shared`.
- Feature service: override → plan → default → off; 60-second cache; `requireFeature()` for routes; `assertFeatureEnabled()` for services and the reminder timer; `403 FEATURE_DISABLED`.
- CLI for the platform owner to set plans and overrides, with audit log.
- `FeaturesProvider`, `useFeature()` and `<FeatureGate>` for both apps (each track wires them in: D1 from `/auth/me`, B1 from `/public/b/:slug`).
- _Done when:_ changing a feature for one business in the database changes what the API allows for that business only, with no deploy.

### Dashboard + API track ([details](./PLAN_DASHBOARD.md))

| Phase | Scope                                                                       | Weeks |
| ----- | --------------------------------------------------------------------------- | ----- |
| D1    | Login, sessions, dashboard shell, client onboarding CLI                     | 1     |
| D2    | Business profile, services, opening hours, days off, booking link + QR      | 1.5   |
| D3    | Daily schedule, appointment actions, reschedule, manual bookings, customers | 1.5   |
| D4    | Reminder settings, previews, tomorrow's reminder status                     | 1     |
| D5    | (Later) Platform admin screen for clients, plans and features               | 1     |

### Booking + API track ([details](./PLAN_BOOKING.md))

| Phase | Scope                                                       | Weeks |
| ----- | ----------------------------------------------------------- | ----- |
| B1    | Booking page, services, app shell, English/Urdu             | 1     |
| B2    | Date and time picker with live free slots                   | 1     |
| B3    | Contact details, hold, confirm, confirmation with reference | 1.5   |
| B4    | Manage booking from a link: view, cancel, reschedule        | 1     |
| B5    | WhatsApp + SMS confirmations, reminders, replies, webhooks  | 2.5   |
| B6    | Urdu voice-call reminders (`reminders.voice`)               | 2     |

### Launch

**L1: Launch (1 week)**

- Rate limits reviewed on all public routes, daily database backups + a restore test, sending hours, privacy policy, deploy to the VM, monitoring of `/health`.

### Recommended order (one developer)

The tracks are independent after C3, so with two developers they run in parallel. Working alone, alternate between them so each step gives something usable:

```
C2 → C3 → B1 → B2 → B3 → D1 → D2 → D3 → B4 → B5 + D4 → ★ MVP pilot → B6 → L1 → D5
```

| Milestone                | After              | What works                                                                  |
| ------------------------ | ------------------ | --------------------------------------------------------------------------- |
| Customers can book       | B3 (week ~6)       | The demo business takes real bookings through its link                      |
| Owners can run their day | D3 (week ~10)      | Set-up and the daily schedule in the dashboard                              |
| **MVP pilot**            | B5 + D4 (week ~15) | Bookings plus WhatsApp/SMS confirmations and reminders, for one real client |
| Premium ready            | B6 (week ~17)      | Voice-call reminders for clients with the feature                           |
| Launch                   | L1 (week ~18)      | Live for paying clients                                                     |

Estimates assume part-time work by one developer.

### Later

- **Online payments** (JazzCash, Easypaisa, Safepay) behind the `payments` feature: the booking track's confirm step and the dashboard's payment views.
- Multiple staff per business (`staff.multiple`), custom branding (`branding.custom`) beyond logo and colour.
- D5 platform admin screen (the CLI covers this until then).

## Open decision

One calendar per business or several staff members? `appointments.staff_id` is nullable from the start, and multiple staff is planned as the `staff.multiple` feature. For a business with several staff, the exclusion constraint keys on `staff_id` instead of `business_id`.

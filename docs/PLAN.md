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

-- feature flags (Phase 3, details in FEATURE_FLAGS.md)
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

### Phase 0: Foundations ✅ done

- npm workspaces, TypeScript, ESLint, Prettier, CI (format, lint, typecheck, migrate + rollback, test, build).
- Docker Compose with Postgres; Knex with a migration runner (`db:migrate`, `db:rollback`, `db:status`, `db:make`) and the first migration (`btree_gist`).
- Fastify API: `/health` (200 when Postgres is up, 503 when it's down), shared error shape, CORS for both apps, clean shutdown.
- Booking app and dashboard skeletons (the dashboard shows the API status).
- **Start the long approvals now:** Meta Business verification + WhatsApp templates, SMS sender ID.

### Phase 1: Coding standards ✅ done

- [CODING_STANDARDS.md](./CODING_STANDARDS.md): general rules, naming, files and imports, TypeScript, frontend, backend, database, shared package, feature flags, testing, git.
- ESLint enforces what a linter can check: function declarations instead of arrow-function constants, `interface` in the frontends, `type` in the API and shared package, no `any`, type-only imports, no `console.log`.
- Existing code brought in line: API split into `modules/<feature>/`, `AppError` for expected failures, dashboard API calls in `lib/api-client.ts`, Fastify's internal error codes mapped to `BAD_REQUEST`.
- _From now on:_ every phase follows these standards, and they're updated when a convention changes.

### Phase 2: Database and booking logic (weeks 2–3)

- Migrations for the data model: businesses, users, sessions, services, schedules, time off, customers, appointments, reminders.
- Slot engine (`modules/slots/`): opening hours − breaks − time off − bookings, split by service duration, with unit tests.
- Hold → confirm, exclusion constraint → 409 `SLOT_TAKEN`, reference codes, expire-holds timer.
- Tenant isolation built in from the first query.
- _Done when:_ two simultaneous confirms on one slot give one success and one 409 (test against real Postgres).

### Phase 3: Feature flags (week 4)

Design: [FEATURE_FLAGS.md](./FEATURE_FLAGS.md).

1. **Schema:** migrations for `features`, `plans`, `plan_features`, `business_features`, `feature_audit_log`, and `businesses.plan_id`. Seed the initial features (WhatsApp, SMS, voice reminders, payments, multiple staff, custom branding) and the Basic / Standard / Premium plans.
2. **Shared keys:** `FeatureKeys` and `FeatureKey` in `packages/shared`, used by the API and both apps.
3. **Backend:** `modules/features/` with the resolution rules (override → plan → default → off), a 60-second in-memory cache cleared on change, `requireFeature()` for routes, `assertFeatureEnabled()` for services and background tasks, and `403 FEATURE_DISABLED`. A startup check warns about keys missing from the database.
4. **Managing flags:** a CLI for the platform owner (`npm run features -- set <slug> <feature> on|off`, `... plan <slug> <plan>`), writing to the audit log. Platform-admin API endpoints behind the `platform_admin` role.
5. **Frontend:** `FeaturesProvider`, `useFeature()` and `<FeatureGate>` in both apps. `GET /public/b/:slug` returns customer-facing features now; `GET /auth/me` adds them when login arrives in Phase 4.
6. **Tests:** every resolution rule, the 403 guard, tenant isolation, and fail-closed behaviour when flags can't be loaded.

- _Done when:_ switching a feature for one business in the database changes what the API allows for that business only, with no deploy.

### Phase 4: Dashboard setup (week 5)

- Owner login; business profile, services, weekly hours, breaks, time off; booking link + QR code.
- Dashboard loads the business's features from `/auth/me`; settings for disabled features are hidden.
- Onboarding a new client (creating the business, owner account and plan) via the platform-admin CLI.

### Phase 5: Booking app (weeks 6–7)

- The 5 steps: service, date & time (7 days, booked times crossed out), contact details + reminder channels, summary, confirmation with reference.
- Reminder channel choices show only the channels enabled for that business.
- English/Urdu, mobile-first.

### Phase 6: Dashboard operations (week 8)

- Daily schedule; confirm, cancel, complete, no-show; reschedule to open slots only.

### Phase 7: WhatsApp + SMS (weeks 9–11)

- Confirmation message; reminders created/moved/removed with the booking; reminder settings (channels, 24h before / day before 10:00 / day before 18:00, preview).
- The timer sends due reminders and retries failures (max 3 attempts); delivery webhooks update the status; Confirm/Reschedule replies.
- Each send checks `reminders.whatsapp` / `reminders.sms` for that business; a disabled channel's reminder is skipped, not sent.
- Tomorrow's list with sent / delivered / answered / failed / skipped.
- _Done when:_ **pilot with one real business (MVP).**

### Phase 8: Voice reminders (weeks 12–13)

- Behind the `reminders.voice` feature.
- Urdu recording, outbound call, keypad response (1 confirm / 2 reschedule), retries, outcome in the dashboard.

### Phase 9: Launch (week 14)

- Rate limits on public routes, daily database backups + a restore test, sending only during sensible hours, privacy policy, deploy to the VM.

### Later

- **Online payments** (JazzCash, Easypaisa, Safepay) behind the `payments` feature, for the clients who buy it.
- Multiple staff per business (`staff.multiple`), custom branding (`branding.custom`).
- A platform-admin screen for managing clients, plans and features (the CLI covers this until then).

## Open decision

One calendar per business or several staff members? `appointments.staff_id` is nullable from the start, and multiple staff is planned as the `staff.multiple` feature. For a business with several staff, the exclusion constraint keys on `staff_id` instead of `business_id`.

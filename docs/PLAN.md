# Implementation plan

Appointment booking and reminders: customers book through a shared link (WhatsApp / QR code), get a reminder one day before (WhatsApp, SMS, automated call in Urdu), and the business manages everything from a dashboard.

**Scale:** 500–1000 users. One API process and one Postgres database handle this comfortably, so there's no Redis, queue, message broker or separate worker.

**Scope for now:** no online payments. Customers pay at the business, and the summary step shows the price with "Pay at the business".

## Architecture

```
booking app (Vite + React) ──┐
                             ├──► API (Fastify + Knex) ──► Postgres
dashboard   (Vite + React) ──┘        │
                                      └── built-in timer, every minute:
                                          expire old holds, send due reminders
WhatsApp / SMS / voice providers ──webhooks──► API
```

## Tech stack

| Layer                   | Choice                                                                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Repo                    | npm workspaces (`apps/*`, `packages/*`), `concurrently` for `npm run dev`                                        |
| API                     | Node.js 22 + Fastify 5 + TypeScript                                                                              |
| Database                | Postgres 17 + Knex 3 (migrations in TypeScript)                                                                  |
| Validation              | Zod; shared schemas in `packages/shared`                                                                         |
| Booking app + dashboard | Vite + React + Tailwind (react-router and TanStack Query added when needed)                                      |
| Owner login             | Email + password (argon2), httpOnly session cookie; sessions table in Postgres                                   |
| Background work         | A `setInterval` timer inside the API, using `FOR UPDATE SKIP LOCKED` so a second API instance would also be safe |
| Messaging               | WhatsApp Cloud API, an SMS provider, a voice provider; each one a small module with the same `send()` shape      |
| Testing                 | Vitest                                                                                                           |
| Hosting                 | One small VM: Docker Compose (Postgres + API), the two apps served as static files by nginx/Caddy                |

## Repo layout

```
apps/api/src
  app.ts            Fastify setup, error handling
  env.ts            env validation
  db/               knex.ts, tables.ts, migrations/
  routes/           health, public (booking), dashboard, webhooks
  lib/              slot engine, ref codes, time helpers
  jobs/             timer tasks (Phase 1: expire holds, Phase 5: reminders)
  messaging/        whatsapp.ts, sms.ts, voice.ts (Phase 5–6)
apps/booking        customer app
apps/dashboard      business app
packages/shared     zod schemas + types
```

## Data model

```
businesses     id, slug, name, logo_url, timezone, reminder_settings jsonb
users          id, business_id, email, password_hash
sessions       id, user_id, expires_at
services       id, business_id, name, duration_min, price, active
schedules      business_id, weekday, opens, closes, breaks jsonb
time_off       business_id, starts_at, ends_at, reason
customers      id, business_id, name, phone
appointments   id, ref_code, business_id, staff_id NULL, service_id, customer_id,
               during tstzrange, status (held|confirmed|cancelled|completed|no_show|expired),
               hold_expires_at, reminder_channels text[], notes, created_at
reminders      id, appointment_id, channel, send_at, status, attempts, last_error, provider_msg_id
```

**Double-booking guard:**

```sql
ALTER TABLE appointments ADD CONSTRAINT no_overlap
EXCLUDE USING gist (business_id WITH =, during WITH &&)
WHERE (status IN ('held','confirmed'));
```

Insert error `23P01` becomes HTTP 409 `SLOT_TAKEN`. Before creating a hold, the same transaction marks that business's expired holds as `expired`, so a stale hold never blocks a slot.

## API

**Public (booking app):**

- `GET  /public/b/:slug`: business + services
- `GET  /public/b/:slug/slots?serviceId&date`: open times for 7 days
- `POST /public/b/:slug/holds`: hold a slot for 10 minutes
- `POST /public/holds/:id/confirm`: contact details + reminder channels, returns reference
- `GET  /public/bookings/:ref`, `POST .../cancel`, `POST .../reschedule`

**Dashboard (login cookie):**

- `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- `GET/PUT /business`, CRUD `/services`, `/schedule`, `/time-off`
- `GET /appointments?date=`, `PATCH /appointments/:id`, `POST /appointments/:id/reschedule`
- `GET/PUT /reminder-settings`, `GET /reminders?date=tomorrow`

**Webhooks:** `/webhooks/whatsapp`, `/webhooks/sms`, `/webhooks/voice`

## Phases

### Phase 0: Foundations ✅ done and checked

- npm workspaces, TypeScript, ESLint, Prettier, CI (format, lint, typecheck, migrate + rollback, test, build).
- Docker Compose with Postgres; Knex with a migration runner (`db:migrate`, `db:rollback`, `db:status`, `db:make`) and the first migration (`btree_gist`).
- Fastify API: `/health` (200 when Postgres is up, 503 when it's down), shared error shape, CORS for both apps, clean shutdown.
- Booking app and dashboard skeletons (the dashboard shows the API status).
- **Start the long approvals now:** Meta Business verification + WhatsApp templates, SMS sender ID.

### Phase 1: Database and booking logic (weeks 2–3)

- Migrations for the data model + row types.
- Slot engine in `lib/slots.ts` (opening hours − breaks − time off − bookings, split by service duration) with unit tests.
- Hold → confirm, exclusion constraint → 409, reference codes, expire-holds timer.
- _Done when:_ two simultaneous confirms on one slot give one success and one 409 (test against real Postgres).

### Phase 2: Dashboard setup (week 4)

- Owner login; business profile, services, weekly hours, breaks, time off; booking link + QR code.

### Phase 3: Booking app (weeks 5–6)

- The 5 steps: service, date & time (7 days, booked times crossed out), contact details + reminder channels, summary, confirmation with reference.
- English/Urdu, mobile-first.

### Phase 4: Dashboard operations (week 7)

- Daily schedule; confirm, cancel, complete, no-show; reschedule to open slots only.

### Phase 5: WhatsApp + SMS (weeks 8–10)

- Confirmation message; reminders created/moved/removed with the booking; reminder settings (channels, 24h before / day before 10:00 / day before 18:00, preview).
- The timer sends due reminders and retries failures (max 3 attempts); delivery webhooks update the status; Confirm/Reschedule replies.
- Tomorrow's list with sent / delivered / answered / failed.
- _Done when:_ **pilot with one real business (MVP).**

### Phase 6: Voice reminders (weeks 11–12)

- Urdu recording, outbound call, keypad response (1 confirm / 2 reschedule), retries, outcome in the dashboard.

### Phase 7: Launch (week 13)

- Rate limits on public routes, daily database backups + a restore test, sending only during sensible hours, privacy policy, deploy to the VM.

### Later

- Online payments (JazzCash, Easypaisa, Safepay), multiple staff per business, more businesses on one install.

## Open decision

One calendar per business or several staff members? `appointments.staff_id` is nullable from the start. With several staff, the exclusion constraint keys on `staff_id` instead of `business_id`.

# Implementation plan

Appointment booking and reminders: customers book through a shared link (WhatsApp / QR code), get a reminder one day before (WhatsApp, SMS, automated call in Urdu), and the business manages everything from a dashboard.

**Scope for now:** no online payments. Customers pay at the business; the summary step shows the price and "Pay at the business". Payments come back later as a `PaymentProvider` adapter.

## Architecture

```
booking app (book.yourapp.com)  ──┐
                                  ├──► API (api.yourapp.com) ──► Postgres
dashboard (app.yourapp.com)     ──┘          │
                                             └──► Redis ◄── worker (reminders, webhooks)
WhatsApp / SMS / Voice providers ──webhooks──► API
```

The booking app and dashboard are separate frontends; both talk only to the API.

## Tech stack

| Layer | Choice |
|---|---|
| Monorepo | **npm workspaces** + Turborepo (task running and caching) |
| API | Node.js 22 + **Fastify 5** + TypeScript |
| Validation / contracts | **Zod**, shared through `@appt/contracts` |
| Database access | **Knex 3** + `pg`, migrations in TypeScript |
| Database | **Postgres 17** with `btree_gist` (exclusion constraint against double-booking) |
| Queue | **Redis 7 + BullMQ** (reminders, retries, hold expiry, webhooks) |
| Booking app | **Next.js** (server rendering for WhatsApp link previews and fast mobile loads) |
| Dashboard | **Vite + React** (TanStack Query + Router added in Phase 2) |
| UI | Tailwind CSS 4 (+ shadcn/ui), i18n English + Urdu (right-to-left) |
| Auth (owners only) | Own email + password: argon2 hashes, httpOnly session cookie on the parent domain |
| Time | `timestamptz` in UTC; `date-fns-tz` with the business time zone |
| Messaging | Meta WhatsApp Cloud API; local PTA-compliant SMS aggregator (Twilio fallback); Twilio Voice or a local IVR vendor, all behind adapters |
| Testing | Vitest, Testcontainers (real Postgres), Playwright |
| Ops | Docker Compose on one VM to start, managed Postgres, Sentry, pino logs |

## Repo layout

```
apps/api            Fastify: public booking routes, dashboard routes, webhooks
apps/worker         BullMQ workers
apps/booking        customer web app (Next.js)
apps/dashboard      business web app (Vite + React)
packages/db         Knex instance, migrations, row types
packages/core       slot engine, booking rules, ref codes (pure TS)
packages/contracts  Zod schemas + types shared by api and frontends
packages/config     env loading + validation
packages/providers  whatsapp | sms | voice adapters + fakes (Phase 5)
```

## Data model

```
businesses     id, slug, name, logo_url, timezone, reminder_settings jsonb
users          id, business_id, email, password_hash, role
sessions       id, user_id, expires_at
services       id, business_id, name, duration_min, price, active
schedules      business_id, weekday, opens, closes, breaks jsonb
time_off       business_id, starts_at, ends_at, reason
customers      id, business_id, name, phone_e164
appointments   id, ref_code, business_id, staff_id NULL, service_id, customer_id,
               during tstzrange, status (held|confirmed|cancelled|completed|no_show),
               hold_expires_at, reminder_channels text[], notes
appointment_events  appointment_id, type, actor, at
reminders      id, appointment_id, channel, send_at, status, attempts, provider_msg_id
reminder_events     reminder_id, type, payload jsonb, at
```

Double-booking guard:

```sql
ALTER TABLE appointments ADD CONSTRAINT no_overlap
EXCLUDE USING gist (business_id WITH =, during WITH &&)
WHERE (status IN ('held','confirmed'));
```

Insert failures with code `23P01` become HTTP 409 `SLOT_TAKEN`.

## API surface

**Public (booking app):** no auth, rate-limited

- `GET  /public/b/:slug`: business + services
- `GET  /public/b/:slug/slots?serviceId&from&days=7`
- `POST /public/b/:slug/holds`: hold a slot (10 min)
- `POST /public/holds/:id/confirm`: contact details + reminder channels, returns reference
- `GET  /public/bookings/:ref?token=`, `POST .../reschedule`, `POST .../cancel`

**Dashboard:** session cookie

- `auth/*`, `business`, `services`, `schedule`, `time-off`
- `GET /appointments?date=`, `PATCH /appointments/:id`, `POST /appointments/:id/reschedule`
- `GET/PUT /reminder-settings`, `GET /reminders/queue?date=tomorrow`, `GET /reminders/preview`

**Webhooks:** `/webhooks/whatsapp`, `/webhooks/sms`, `/webhooks/voice`. Each verifies the signature and hands off to the queue.

## Phases

### Phase 0: Foundations (week 1) ✅ scaffolded
- npm workspaces monorepo, TypeScript, ESLint, Prettier, Turborepo, CI.
- Docker Compose (Postgres 17, Redis 7), Knex setup + first migration (`btree_gist`, `citext`).
- Fastify API with `/health` (database + Redis) and `/health/live`, shared error shape, CORS, helmet, Sentry, graceful shutdown.
- Worker skeleton with a heartbeat job; booking app and dashboard skeletons.
- **Start the long approvals now:** Meta Business verification + WhatsApp templates; SMS sender ID registration.
- *Done when:* `npm run dev` starts all four apps and CI is green.

### Phase 1: API core and slot engine (weeks 2–3)
- Migrations for the data model, row types, repositories.
- Slot engine in `packages/core` with thorough unit tests.
- Hold → confirm flow, exclusion constraint → 409, hold-expiry job, reference codes.
- *Done when:* two simultaneous confirms on one slot give one success and one 409 (Testcontainers test).

### Phase 2: Dashboard setup (week 4)
- Owner sign-up/login + sessions; business profile, services, weekly hours, breaks, time off.
- Booking link and QR code download.
- *Done when:* a business can be fully configured from the dashboard.

### Phase 3: Booking app (weeks 5–6)
- The 5 steps: service, date & time (7 days, booked slots crossed out, refreshes every ~5s), contact details + reminder channels, summary, confirmation with reference.
- WhatsApp link preview tags, English/Urdu, mobile-first.
- *Done when:* Playwright covers the happy path and "slot taken mid-flow" on a mobile viewport.

### Phase 4: Dashboard operations (week 7)
- Daily schedule; confirm, cancel, complete, no-show; reschedule to open slots only; appointment history.
- *Done when:* an owner can run a full day from the dashboard.

### Phase 5: WhatsApp + SMS (weeks 8–10)
- Provider adapters; booking confirmation message; reminders created, moved and deleted with the booking.
- Reminder settings: channels on/off, 24h before / day before 10:00 / day before 18:00, message preview.
- Delivery webhooks, Confirm/Reschedule button replies, tomorrow's queue with delivered/answered/retry status, SMS fallback.
- *Done when:* **pilot with one real business (MVP).**

### Phase 6: Voice reminders (weeks 11–12)
- Urdu recording, outbound call, keypad response (1 confirm / 2 reschedule), retry rules, call script preview, outcomes in the queue, cost cap per business.

### Phase 7: Hardening (week 13)
- Optional phone OTP, abuse limits, backups + restore drill, queue failure alerts, send-hours limits in Pakistan time, privacy policy.

### Later
- Online payments (JazzCash, Easypaisa, Safepay, bank transfer verification) behind a `PaymentProvider` adapter.
- Multiple staff per business, SaaS onboarding, analytics, calendar sync.

## Open decision

One calendar per business or several staff members? `appointments.staff_id` is nullable from the start. If several staff are needed, the exclusion constraint keys on `staff_id` instead of `business_id`.

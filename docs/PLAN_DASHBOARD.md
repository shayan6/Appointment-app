# Plan: Dashboard + API

The business owner's side: logging in, setting up the business, running the day's appointments, and controlling reminders. This track covers the dashboard app (`apps/dashboard`) and the API endpoints it uses (`apps/api`).

The customer's side is in [PLAN_BOOKING.md](./PLAN_BOOKING.md). The shared foundation both tracks build on, and the order to work in, are in [PLAN.md](./PLAN.md).

**Starts after:** Shared core phases C2 (database and booking core) and C3 (feature flags).

## Phases at a glance

| Phase | What the owner can do afterwards                                    | Weeks |
| ----- | ------------------------------------------------------------------- | ----- |
| D1    | Log in and see an empty dashboard for their business                | 1     |
| D2    | Set up services, opening hours and days off; share the booking link | 1.5   |
| D3    | See and manage the day's appointments, add bookings by hand         | 1.5   |
| D4    | Choose and preview reminders, see tomorrow's reminder status        | 1     |
| D5    | (Later) Platform admin screen for clients, plans and features       | 1     |

---

## D1: Login and dashboard shell

**API** (`modules/auth/`)

| Endpoint            | Purpose                                                           |
| ------------------- | ----------------------------------------------------------------- |
| `POST /auth/login`  | Email + password → sets an httpOnly session cookie                |
| `POST /auth/logout` | Ends the session                                                  |
| `GET /auth/me`      | Current user, their business, and the business's enabled features |

- Passwords hashed with scrypt (`lib/passwords.ts`, built into Node); sessions stored in the `sessions` table with an expiry; the cookie is `httpOnly`, `secure` in production and `sameSite=lax`.
- A `requireAuth` hook puts `userId` and `businessId` on the request. Every dashboard route uses it, and takes the business **only** from the session.
- Rate limit on `/auth/login` (e.g. 5 attempts per minute per IP and email).
- **Onboarding a client** (no screen yet): `npm run admin -- create-business --name "..." --slug ... --owner-email ... --plan basic` creates the business, the owner account and the plan, and prints a temporary password.

**Dashboard**

- react-router, with a login page and a protected layout (header with the business name, side navigation, logout).
- `AuthProvider` loads `/auth/me` once; `FeaturesProvider` takes the features from it.
- `lib/api-client.ts` gains `post`, `put`, `patch`, `delete`, and turns API error responses into a typed error the screens can show.
- Redirect to login when any request returns 401.

**Done when:** an owner created with the CLI can log in, sees their business name, and is logged out after the session expires. Tests cover wrong password, expired session, and that a session for business A can't read business B.

## D2: Business setup

**API**

| Endpoint                                                                       | Purpose                                                                                  |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `GET /business`, `PUT /business`                                               | Name, slug, logo, time zone, address, contact phone                                      |
| `GET /services`, `POST /services`, `PUT /services/:id`, `DELETE /services/:id` | Services with duration and price (deleting archives it if it has bookings)               |
| `GET /opening-hours`, `PUT /opening-hours`                                     | Weekly opening hours: one or more intervals per day (gaps are breaks), saved as one unit |
| `GET /time-off`, `POST /time-off`, `DELETE /time-off/:id`                      | Holidays and closures                                                                    |

- Validation: durations in 5-minute steps, intervals on the same day don't overlap (the database also enforces this), time-off end after start, slug unique and URL-safe.
- Changing hours or adding time off never cancels existing bookings automatically. The response lists bookings that now fall outside opening hours, so the owner can decide.

**Dashboard**

- **Services:** list, add/edit form (name, duration, price), active/inactive toggle.
- **Opening hours:** one row per weekday with open/closed and one or more time ranges (e.g. 09:00–13:00 and 14:00–18:00 for a lunch break); "copy Monday to all weekdays".
- **Days off:** list and add form with date range and reason.
- **Booking link:** the public URL with a copy button, a WhatsApp share button, and a downloadable QR code (PNG) for printing.
- **Custom branding** settings (logo, colour) shown only when `branding.custom` is on; the API rejects them otherwise.

**Done when:** a new business can be fully set up from the dashboard, and the booking app shows the changes straight away.

## D3: Daily schedule and appointments

**API**

| Endpoint                            | Purpose                                                                                |
| ----------------------------------- | -------------------------------------------------------------------------------------- |
| `GET /appointments?date=`           | The day's appointments with service, customer and reminder status per channel          |
| `GET /appointments/:id`             | One appointment with its history                                                       |
| `PATCH /appointments/:id`           | Change status: confirm, cancel, complete, no-show                                      |
| `POST /appointments/:id/reschedule` | Move to another free slot                                                              |
| `GET /slots?serviceId&date`         | Free slots, for rescheduling and manual bookings (same slot engine as the booking app) |
| `POST /appointments`                | Manual booking (phone or walk-in customer)                                             |
| `GET /customers?search=`            | Find customers by name or phone                                                        |

- Status changes follow fixed rules (e.g. a cancelled appointment can't be completed). Invalid changes return `409`.
- Rescheduling and manual booking go through the same booking service as the booking app, so the double-booking guard applies.
- Cancelling or rescheduling notifies the customer (once messaging exists, see the booking track's B5) and moves or removes their reminders.
- Every change is written to the appointment's history: who, what, when.

**Dashboard**

- **Today view:** a timeline or list of the day's appointments, with date navigation (previous / today / next). Each row shows time, service, customer, status and reminder status icons.
- **Appointment panel:** details, history, and actions (confirm, cancel with optional reason, complete, no-show, reschedule).
- **Reschedule:** a date picker showing only free slots.
- **New booking** button for phone and walk-in bookings.
- **Customers:** searchable list with each customer's past and upcoming appointments.

**Done when:** an owner can run a full day from the dashboard; rescheduling to a taken slot is impossible; the customer's booking page shows changes made in the dashboard.

## D4: Reminder settings and status

**API**

| Endpoint                                           | Purpose                                                                                |
| -------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `GET /reminder-settings`, `PUT /reminder-settings` | Which channels are on, send time, message language                                     |
| `GET /reminder-settings/preview?channel=`          | The message or call script as the customer will get it                                 |
| `GET /reminders?date=`                             | Reminders for a day with status: scheduled, sent, delivered, answered, failed, skipped |
| `POST /reminders/:id/retry`                        | Retry one failed reminder                                                              |

- Only channels enabled for the business by feature flags can be switched on: `reminders.whatsapp`, `reminders.sms`, `reminders.voice`. The API rejects anything else with `403 FEATURE_DISABLED`.
- Send-time options: 24 hours before, 10:00 the day before, 18:00 the day before, in the business's time zone.

**Dashboard**

- **Reminder settings:** a toggle per available channel (unavailable ones are hidden, or shown as "available on Premium"), send-time choice, message preview, call-script preview for voice.
- **Tomorrow's reminders:** a list with status per channel, and a retry button for failed ones.

**Done when:** changing the send time moves tomorrow's scheduled reminders; a channel turned off by the platform disappears from the settings and the API refuses it.

**Depends on:** the reminder engine in the booking track's B5 (sending) and B6 (voice). The settings screens can be built first; the status view fills in once sending works.

## D5 (later): Platform admin screen

Until this exists, the CLI from D1 and the feature-flag CLI from shared core C3 do the job.

**API** (`platform_admin` role only)

| Endpoint                                                | Purpose                                                                                  |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `GET /admin/businesses`, `POST /admin/businesses`       | List and onboard clients                                                                 |
| `PUT /admin/businesses/:id/plan`                        | Change a client's plan                                                                   |
| `GET /admin/businesses/:id/features`                    | Effective features, showing whether each comes from the plan, an override or the default |
| `PUT /admin/businesses/:id/features/:key`, `DELETE ...` | Set or remove an override                                                                |
| `GET /admin/plans`, `PUT /admin/plans/:id/features`     | Edit what each plan includes                                                             |

**Dashboard**

- An "Admin" area visible only to platform admins: clients list, client detail with plan and feature switches, plans editor, and the feature audit log.

**Done when:** you can onboard a client and change their features without the CLI.

---

## Testing for this track

- API route tests for every endpoint: success, validation errors, 401 without a session, and **cross-business access returning 404**.
- Feature-flag tests: settings for a disabled feature return `403 FEATURE_DISABLED`.
- Dashboard: tests for forms with validation rules (opening hours, services) and the appointment actions.

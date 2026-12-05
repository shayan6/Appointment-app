# Plan: Dashboard + API

The business owner's side: logging in, setting up the business, running the day's appointments, and controlling reminders. This track covers the dashboard app (`apps/dashboard`) and the API endpoints it uses (`apps/api`).

The customer's side is in [PLAN_BOOKING.md](./PLAN_BOOKING.md). The shared foundation both tracks build on, and the order to work in, are in [PLAN.md](./PLAN.md).

**Starts after:** Shared core phases C2 (database and booking core) and C3 (feature flags).

## UI library: Ant Design 6

The dashboard is built with [Ant Design](https://ant.design) (`antd` 6, the current major version) and `@ant-design/icons` 6. It's for the dashboard only; the booking app keeps Tailwind, because it's a small, mobile-first customer page with its own look.

- **Why:** the dashboard is forms, tables, date and time pickers, drawers and status tags. Ant Design has all of these ready, consistent and accessible, so the work goes into the business logic instead of building inputs.
- **Version:** antd 6 needs React 18 or newer (the dashboard uses React 19) and `@ant-design/icons` 6. No React 19 compatibility patch is needed.
- **Installed in D1:** `npm install antd @ant-design/icons -w @appt/dashboard`. The dashboard skeleton's Tailwind setup is removed at the same time, so the two styling systems don't fight.
- **Set up once, in `App.tsx`:**
  - `<ConfigProvider>` with the theme (brand colour, border radius, font) as design tokens, and the locale.
  - `<App>` from antd, so `message`, `notification` and `Modal` are used through `App.useApp()` (they follow the theme; the static `message.success()` calls don't).
  - `Layout` + `Menu` for the shell (header, side navigation, content).
- How to use it day to day is in [CODING_STANDARDS.md](./CODING_STANDARDS.md#ant-design-dashboard).

## Phases at a glance

| Phase | What the owner can do afterwards                                         | Weeks |
| ----- | ------------------------------------------------------------------------ | ----- |
| D1    | Log in and see an empty dashboard for their business (Ant Design set up) | 1     |
| D2    | Set up services, opening hours and days off; share the booking link      | 1.5   |
| D3 ✅ | See and manage the day's appointments, add bookings by hand              | 1.5   |
| D4 ✅ | Choose and preview reminders, see tomorrow's reminder status             | 1     |
| D5    | (Later) Platform admin screen for clients and their features             | 1     |

---

## D1: Login and dashboard shell ✅ done

**API** (`modules/auth/`)

| Endpoint            | Purpose                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `POST /auth/login`  | Email + password → sets an httpOnly session cookie; returns the same body as `/auth/me`       |
| `POST /auth/logout` | Ends the session and clears the cookie (fine without a session too)                           |
| `GET /auth/me`      | Current user, their business (null for a platform admin), and the business's enabled features |

- Passwords hashed with scrypt (`utils/passwords.ts`, built into Node). Sessions are stored in the `sessions` table as a hash of the token, never the token itself.
- The cookie `appt_session` is `HttpOnly` and `SameSite=Lax`, and `Secure` in production. It's set and read by `utils/cookies.ts` (about 30 lines), so no cookie plugin is needed.
- **Sessions last 14 days from the last use** (sliding): a request extends the session, writing to the database at most once an hour, and refreshes the cookie when it does. Expired sessions are refused, and an hourly task deletes them.
- `requireAuth` (`modules/auth/auth.guard.ts`) puts `userId`, `businessId` and `role` on `request.auth`, or answers `401 UNAUTHORIZED`. Every dashboard route uses it, and takes the business **only** from the session.
- A wrong password and an unknown email give the same `401 INVALID_CREDENTIALS` "Wrong email or password", and take the same time (an unknown email still checks a password).
- **Rate limits** on `/auth/login`: 5 attempts a minute per email and 20 per IP address (`429 RATE_LIMITED`).
- **Deployment note:** browsers send the `SameSite=Lax` cookie only when the dashboard and the API are on the same site, e.g. `app.example.pk` and `api.example.pk`. Both run on `localhost` in development.
- **Onboarding a client** (no screen until D5):
  - `npm run admin -- create-business --name "City Clinic" --slug city-clinic --owner-email owner@cityclinic.pk --owner-name "Dr. Sana" [--timezone Asia/Karachi]` creates the business and the owner's account in one transaction and prints a temporary password, such as `k7pm-4qxa-9tbe`. A taken slug or email is refused without creating anything.
  - `npm run admin -- reset-password --email owner@cityclinic.pk` gives a new temporary password and logs the user out everywhere.
  - All features start on; switch any off with `npm run features -- off <slug> <feature>`.
- **Tests:** 20 new: login, the cookie's flags, wrong password and unknown email, validation, rate limits, `/auth/me` with and without a valid session, each owner seeing only their own business and features, expiry, sliding renewal, logout, onboarding and password reset, the cookie helpers and temporary passwords.

**Dashboard** ✅ done

- **Ant Design 6** with `ConfigProvider` (theme tokens in `src/theme.ts`: teal like the booking app, 8 px radius; English locale) and antd's `App`. Tailwind is removed from the dashboard (`package.json`, lockfile entry, Vite config).
- **react-router 8** (`createBrowserRouter`): `/login`, and everything else behind `UiRequireAuth`, inside `UiAppShell`.
- **`UiAppShell`**: side menu (`Layout.Sider` + `Menu`, collapses on narrow screens), header with the business name, and the owner's name opening a `Dropdown` with "Log out". Each phase adds its pages to the menu.
- **Login page** (`pages/login/LoginPage.tsx`, `components/login/form/LoginForm.tsx`): `Form` with email and password (marked for password managers), "Please enter…" checks, and the API's answer in an `Alert`: "Wrong email or password.", "Too many attempts…", or a connection message.
- **Session state** in `src/auth/` (`AuthProvider`, `useAuth`): asks `/auth/me` once on start; a 401 from any later request means the session ended, and the owner goes to the login page with "Your session has ended. Please log in again." After logging in they return to the page they were on.
- `FeaturesProvider` takes the features from `/auth/me`, so pages can use `useFeature` and `<FeatureGate>`.
- **Home page**: welcome, the business name, and the booking link with a copy button (`VITE_BOOKING_URL` + `/b/<slug>`). A platform admin account sees a note instead. Unknown paths show a 404 inside the shell.
- `services/api-client.ts`: one `apiRequest` for every method, sending the cookie (`credentials: 'include'`), validating responses with Zod, and turning error responses into `ApiRequestError` with the API's code. `services/auth.service.ts` holds `login`, `logout`, `getMe`.
- **Tests** (`apps/dashboard/test/`, 11): the API client (cookie, JSON, error codes, 401 handling, non-JSON errors), login error messages, the booking link, the login form, the shell, and the home page. Also checked in a browser: logged-out redirect, empty and wrong-password errors, logging in, the cookie being unreadable by JavaScript, reload, 404, logout, an expired session, returning to the wanted page, and a phone-width layout.

**Done when:** an owner created with the CLI can log in, sees their business name, and is logged out after the session expires. Tests cover wrong password, expired session, and that a session for business A can't read business B. ✅

## D2: Business setup ✅ done

**API** (all behind login; the business always comes from the session)

| Endpoint                                                                       | Purpose                                                                                                 |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `GET /business`, `PUT /business`                                               | Name, booking-link slug, time zone, address, contact phone, and the logo (custom branding only)         |
| `GET /services`, `POST /services`, `PUT /services/:id`, `DELETE /services/:id` | Services with duration and price, including hidden ones. Deleting one with bookings archives (hides) it |
| `GET /opening-hours`, `PUT /opening-hours`                                     | The week as one unit: up to 4 ranges a day (gaps are breaks), `24:00` allowed for closing at midnight   |
| `GET /time-off`, `POST /time-off`, `DELETE /time-off/:id`                      | Whole days off in the business's time zone (first and last day included), with an optional reason       |

- All dashboard routes are in one group behind `requireAuth`; `requireBusinessId` answers `403 FORBIDDEN` for a platform admin, who has no business. Another business's service or day off is a `404`.
- Validation (contracts in `packages/shared/src/setup.ts`): durations 5–720 minutes in 5-minute steps, prices ≥ 0, ranges that don't overlap and close after they open, all seven days given once, the last day off not before the first, a slug that's URL-safe and free (`409 CONFLICT`), a known time zone, a logo link starting with `https://`.
- **Bookings are never cancelled by a change.** Saving hours or adding days off returns the upcoming confirmed bookings that no longer fit (outside every range of their day, or inside a closure), and `GET /opening-hours` lists them too.
- A logo needs `branding.custom`; otherwise `403 FEATURE_DISABLED`. Saving other details without the logo field leaves the logo alone. **Decision:** the logo is a link for now; uploading files needs storage, which comes with deployment (L1) or later.

**Dashboard**

- Side menu: Home, Services, Opening hours, Days off, Business.
- **Home:** the booking link with copy, **Share on WhatsApp** (opens WhatsApp with the link ready to send), and antd's `QRCode`, downloadable as a PNG for printing.
- **Services:** `Table` (duration, price, shown or hidden), add and edit in a `Drawer` (`InputNumber` in 5-minute steps, price in rupees, `Switch` for showing on the booking page), delete behind `Popconfirm`; a service with bookings is hidden instead, and the owner is told so.
- **Opening hours:** one row per weekday with a `Switch` and up to four `TimePicker.RangePicker` ranges (`Form.List`), "Copy Monday to all days", and a warning listing bookings outside the hours.
- **Days off:** add with `DatePicker.RangePicker` (no past days) and a reason; a `Table` of upcoming closures with remove; the same warning for bookings inside new days off.
- **Business:** name, booking link (with a warning that changing it breaks shared links and QR codes), time zone (searchable), address, phone, and the logo link when custom branding is on. After saving, the header and booking link update straight away.
- `hooks/useApiData` loads a page's data with loading, error (with "Try again") and reload.

**Tests:** 15 new in the API (every endpoint against real Postgres, including access, tenant isolation, validation, archive vs delete, slug conflicts, the branding gate, lunch breaks in the booking app's times, and bookings that no longer fit) and 13 new in the dashboard (form value conversions, formatting, error messages, sharing links, and the services table, conflicts warning, days-off table, business form and opening-hours form). Also checked in a browser, with the booking app alongside (26 checks): QR download and WhatsApp link, adding, hiding and deleting services, closing and reopening a day with the bookings warning, copying Monday to all days, adding and removing days off, renaming the business and changing its link, and customers seeing each change at once. The browser run caught a bug the unit tests missed (antd only submits fields that are on screen, so the weekday was lost), now fixed and covered by a test.

**Done when:** a new business can be fully set up from the dashboard, and the booking app shows the changes straight away. ✅

## D3: Daily schedule and appointments ✅ done

**API** (all behind login; the business always comes from the session)

| Endpoint                                       | Purpose                                                                                         |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `GET /appointments?date=`                      | The day's appointments (today by default) with service, customer, price and reminders           |
| `GET /appointments/:id`                        | One appointment with its history: who did what, when                                            |
| `PATCH /appointments/:id`                      | Cancel (with an optional reason), complete or mark as no-show                                   |
| `POST /appointments/:id/reschedule`            | Move to another free slot                                                                       |
| `GET /slots?serviceId&date[&appointmentId]`    | One day's slots for the owner; with `appointmentId`, that appointment's own time counts as free |
| `POST /appointments`                           | Manual booking (phone or walk-in): confirmed straight away, no hold                             |
| `GET /customers?search=`, `GET /customers/:id` | Find customers by name or phone (any format); one customer with all their appointments          |

- **Status rules live in `@appt/shared`** (`ALLOWED_STATUS_CHANGES`, `canChangeStatus`, `availableActions`), so the dashboard offers exactly what the API allows: confirmed → cancelled, completed or no-show; completed ↔ no-show as a correction; cancelled is final. Completed and no-show only once the appointment has started. Anything else is `409 INVALID_STATUS_CHANGE`. **Decision:** no "confirm" action, because every booking is confirmed when it's made.
- **One booking service for both apps.** Rescheduling and manual bookings use the same slot check and the database's `no_overlap` guard as the booking app: a taken time is `409 SLOT_TAKEN`, a time that isn't a slot is `409 SLOT_UNAVAILABLE`.
- **Owners have no minimum notice** (customers need an hour), so a walk-in can be booked for the next free slot; past times are still refused. A since-hidden service can still be rescheduled; new bookings use visible services only.
- Manual bookings check reminder channels against the feature flags (`403 FEATURE_DISABLED`), get a booking reference, and are recorded as booked by the owner. Since B5a they also get a manage-link token, and the customer gets the confirmation message with the link.
- Every change is written to `appointment_events` with the owner's user id; the history shows their name. Holds and expired holds never reach the dashboard (`404`).
- Reminder status per chosen channel comes from the reminders B5b schedules (`null` where there's none). Since B5a the customer gets a message when the owner cancels or moves a booking, and since B5b their reminders move or are cancelled with it.
- Customer search matches part of the name, or the digits of the number: `0300 123` also finds `+923001234567`. Fifty at a time, most recently active first.

**Dashboard**

- Side menu: Home, **Appointments**, **Customers**, Services, Opening hours, Days off, Business.
- **Appointments:** the day in a `Table` (time, customer and phone, service and reference, status `Tag`, reminder `Badge`s), with previous / today / next and a `DatePicker`. "Today" is the business's, not the device's. The day and the open appointment are in the address (`?date=2026-11-30&appointment=<id>`), so reload and Back work, and other pages link straight to an appointment.
- **Appointment drawer:** `Descriptions` with call and WhatsApp links, the actions allowed right now, cancel behind a `Popconfirm` with an optional reason, and a `Timeline` of the history ("Moved from … to … by Dr. Sana").
- **Reschedule:** a day and its free times as buttons (taken ones disabled). If someone books the chosen time meanwhile, the owner is told and the times reload. The list follows the appointment to its new day.
- **New booking:** service, day and time, phone with suggestions from existing customers (picking one fills the name), name, reminder channels that are switched on, and notes.
- **Customers:** `Table` with search as you type; a drawer with contact links and upcoming and past appointments, each opening on its day.
- The "bookings outside your opening hours" warning now links to each booking.
- Owners are told that customers aren't messaged about changes yet, so they let them know themselves.

**Tests:** 24 new in the API (every endpoint against real Postgres: access, cross-business 404s, the status rules, reschedule onto taken and closed times and within its own time, a hidden service, manual bookings with taken times, switched-off channels and the owner's zero notice, slots, customer search by name and local phone numbers), 7 in `@appt/shared` for the status rules, and 15 in the dashboard (dates in the business's time zone, history wording, reminder states, the table, the drawer's actions for upcoming, started and cancelled appointments, the booking form, and the customer's appointments). Also checked in a browser with the booking app alongside (42 checks): completing and correcting, day navigation and reload, rescheduling, a time taken by a customer while the owner was moving someone there, cancelling with a reason, a phone booking found by number, the booking app showing every change, customer search and links, the days-off warning's links, and a phone-width layout.

**Done when:** an owner can run a full day from the dashboard; rescheduling to a taken slot is impossible; the customer's booking page shows changes made in the dashboard. ✅

## D4: Reminder settings and status ✅ done

**API** (`modules/reminders/`: `reminders.routes.ts`, `reminder-settings.service.ts`, `reminders-day.service.ts`, `reminder-channels.ts`)

| Endpoint                                  | Purpose                                                                                                        |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `GET /reminder-settings`                  | Each channel the platform allows, with whether the owner offers it; the send time; the message language        |
| `PUT /reminder-settings`                  | Saves them. A new send time moves the reminders still waiting for their first try                              |
| `GET /reminder-settings/preview?channel=` | The reminder as a customer gets it, for an example booking (first service, tomorrow 10:00), in either language |
| `GET /reminders?date=`                    | The reminders for one day's appointments (tomorrow unless a date is given), with status and appointment        |
| `POST /reminders/:id/retry`               | Sets a failed reminder to go out with the next run of the reminder task                                        |

- **Two switches decide a channel:** the platform's feature flag (per client) and, within it, the owner's switch (`businesses.reminder_channels`). A channel is offered only when both are on. `reminder-channels.ts` is the one place that combines them, and the booking page, `/auth/me`, confirm, dashboard bookings, confirmation messages and the reminder sender all ask it, so a channel the owner switches off disappears for customers at once, and its waiting reminders are skipped when they come due.
- **Voice is off to start with** for every business (calls come in B6), so the booking page no longer offers a call that wouldn't happen. The owner can switch it on.
- A channel the platform has switched off isn't listed, and can't be switched on or previewed (`403 FEATURE_DISABLED`). The owner can preview a channel before switching it on.
- **A new send time moves waiting reminders.** One whose new time has already passed goes out at the next sending moment (within 08:00–21:00) instead of being dropped, or is `skipped` if that would be after the appointment starts. Sent reminders and ones mid-retry are left alone.
- **Retry** is for `failed` reminders only (`409` otherwise), for a confirmed appointment that hasn't started, on a channel still offered (`403`), and only the business's own (`404` for another's).

**Dashboard** (`pages/reminders/`, `components/reminders/`)

- **Reminders** in the side menu.
- **Reminder settings:** a `Switch` per channel the platform allows (voice with a note that calls come later), the send time as a `Radio.Group`, the message language. Saving refreshes the login's features, so the booking drawer offers the new channels straight away.
- **Preview:** the reminder for any allowed channel and language, Urdu right to left.
- **Tomorrow's reminders:** a `Table` with time, customer, service, channel, status `Badge` (the reason on hover for failed and skipped ones), when it was sent or is due, and a **Retry** button for failed ones.

**Tests:** API: 4 unit tests for the channel rule, 2 for `localDayRange`, and 18 integration tests (login required on every route, default settings, saving, platform-off channels hidden and refused, bad input, owner-off channels gone from the booking page, `/auth/me`, confirm and dashboard bookings, and skipped for messages and reminders, moving waiting reminders, keeping sent and retrying ones, the next-sending-moment rule, previews in both languages and for channels not yet on, the day's list, tomorrow by default, other businesses, and retry's rules). Dashboard: 14 component and utility tests (settings form, preview, table, labels). Five older tests now switch voice on first, since it starts off. Deliberately breaking the code in 15 ways (the owner's switch, platform checks, moving reminders, the passed-time rule, retrying ones, retry rules, business isolation, previews, `/auth/me`, the voice default, the dashboard's retry button and Urdu direction) makes the tests fail. All 405 tests in the repo pass (API 276, shared 19, booking app 55, dashboard 55), ESLint passes on every package, and the migrations run up, down and up again.

**Done when:** changing the send time moves tomorrow's scheduled reminders; a channel turned off by the platform disappears from the settings and the API refuses it. ✅

## D5 (later): Platform admin screen

Until this exists, the CLI from D1 and the feature-flag CLI from shared core C3 do the job.

**API** (`platform_admin` role only)

| Endpoint                                                | Purpose                                                                         |
| ------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `GET /admin/businesses`, `POST /admin/businesses`       | List and onboard clients                                                        |
| `GET /admin/businesses/:id/features`                    | Every feature, on/off, and whether it's the default or the client's own setting |
| `PUT /admin/businesses/:id/features/:key`, `DELETE ...` | Switch a feature on/off for a client, or back to the default                    |

**Dashboard**

- An "Admin" area visible only to platform admins: clients `Table`, client detail with a `Switch` per feature, and the feature audit log.

**Done when:** you can onboard a client and switch their features without the CLI.

---

## Testing for this track

- API route tests for every endpoint: success, validation errors, 401 without a session, and **cross-business access returning 404**.
- Feature-flag tests: settings for a disabled feature return `403 FEATURE_DISABLED`.
- Dashboard: tests for forms with validation rules (opening hours, services) and the appointment actions.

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
| D3    | See and manage the day's appointments, add bookings by hand              | 1.5   |
| D4    | Choose and preview reminders, see tomorrow's reminder status             | 1     |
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
- **react-router 8** (`createBrowserRouter`): `/login`, and everything else behind `RequireAuth`, inside `AppShell`.
- **`AppShell`**: side menu (`Layout.Sider` + `Menu`, collapses on narrow screens), header with the business name, and the owner's name opening a `Dropdown` with "Log out". Each phase adds its pages to the menu.
- **Login page** (`pages/LoginPage.tsx`, `components/login/LoginForm.tsx`): `Form` with email and password (marked for password managers), "Please enter…" checks, and the API's answer in an `Alert`: "Wrong email or password.", "Too many attempts…", or a connection message.
- **Session state** in `src/auth/` (`AuthProvider`, `useAuth`): asks `/auth/me` once on start; a 401 from any later request means the session ended, and the owner goes to the login page with "Your session has ended. Please log in again." After logging in they return to the page they were on.
- `FeaturesProvider` takes the features from `/auth/me`, so pages can use `useFeature` and `<FeatureGate>`.
- **Home page**: welcome, the business name, and the booking link with a copy button (`VITE_BOOKING_URL` + `/b/<slug>`). A platform admin account sees a note instead. Unknown paths show a 404 inside the shell.
- `services/api-client.ts`: one `apiRequest` for every method, sending the cookie (`credentials: 'include'`), validating responses with Zod, and turning error responses into `ApiRequestError` with the API's code. `services/auth.service.ts` holds `login`, `logout`, `getMe`.
- **Tests** (`apps/dashboard/test/`, 11): the API client (cookie, JSON, error codes, 401 handling, non-JSON errors), login error messages, the booking link, the login form, the shell, and the home page. Also checked in a browser: logged-out redirect, empty and wrong-password errors, logging in, the cookie being unreadable by JavaScript, reload, 404, logout, an expired session, returning to the wanted page, and a phone-width layout.

**Done when:** an owner created with the CLI can log in, sees their business name, and is logged out after the session expires. Tests cover wrong password, expired session, and that a session for business A can't read business B. ✅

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

- **Services:** `Table` of services; add/edit in a `Modal` or `Drawer` with a `Form` (`Input`, `InputNumber` for duration and price, `Switch` for active); delete behind `Popconfirm`.
- **Opening hours:** one row per weekday with a `Switch` for open/closed and one or more `TimePicker.RangePicker` ranges (e.g. 09:00–13:00 and 14:00–18:00 for a lunch break), using `Form.List` to add and remove ranges; "copy Monday to all weekdays".
- **Days off:** `Table` of closures; add with `DatePicker.RangePicker` and a reason.
- **Booking link:** the public URL with `Typography.Text copyable`, a WhatsApp share button, and antd's `QRCode` component, downloadable as PNG for printing.
- **Custom branding** settings (logo `Upload`, `ColorPicker`) shown only when `branding.custom` is on; the API rejects them otherwise.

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

- **Today view:** a `Table` (or `List`) of the day's appointments, with date navigation (`DatePicker` plus previous / today / next buttons). Each row shows time, service, customer, status as a `Tag`, and reminder status per channel as `Badge`s.
- **Appointment panel:** a `Drawer` with `Descriptions` for the details, a `Timeline` of its history, and actions (confirm, cancel behind `Popconfirm` with an optional reason, complete, no-show, reschedule).
- **Reschedule:** a `DatePicker` and the free slots for that day as selectable buttons.
- **New booking** button for phone and walk-in bookings.
- **Customers:** `Table` with `Input.Search`, and each customer's past and upcoming appointments.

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

- **Reminder settings:** a `Switch` per channel that's on for the business (channels switched off by the platform are hidden), send time as a `Radio.Group`, and the message / call-script preview in a `Card`.
- **Tomorrow's reminders:** a `Table` with status per channel as `Badge`s, and a retry `Button` for failed ones.

**Done when:** changing the send time moves tomorrow's scheduled reminders; a channel turned off by the platform disappears from the settings and the API refuses it.

**Depends on:** the reminder engine in the booking track's B5 (sending) and B6 (voice). The settings screens can be built first; the status view fills in once sending works.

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

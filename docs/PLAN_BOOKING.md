# Plan: Booking + API

The customer's side: opening the booking link, choosing a service and time, booking, managing the booking, and getting the confirmation and reminders. This track covers the booking app (`apps/booking`), the public API endpoints it uses (`apps/api`), and the messaging that reaches customers.

The business owner's side is in [PLAN_DASHBOARD.md](./PLAN_DASHBOARD.md). The shared foundation both tracks build on, and the order to work in, are in [PLAN.md](./PLAN.md).

**Starts after:** Shared core phases C2 (database and booking core, including the demo seed data) and C3 (feature flags). The demo business from `npm run db:seed` means this track doesn't wait for the dashboard's setup screens.

## Phases at a glance

| Phase | What the customer can do afterwards                                            | Weeks |
| ----- | ------------------------------------------------------------------------------ | ----- |
| B1    | Open a business's booking link and see its services                            | 1     |
| B2    | Pick a date and a free time                                                    | 1     |
| B3    | Enter their details, confirm, and get a booking reference                      | 1.5   |
| B4    | View, cancel or reschedule their booking from a link                           | 1     |
| B5    | Get a WhatsApp/SMS confirmation and a reminder the day before, and reply to it | 2.5   |
| B6    | Get an automated Urdu voice-call reminder (clients with the feature)           | 2     |

The steps follow the 5-step customer flow in the design: service → date & time → contact details → confirm → confirmation.

---

## B1: Booking page and services ✅ done

**API** (`modules/public/`), built in C2/C3:

| Endpoint              | Purpose                                                                                                                     |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `GET /public/b/:slug` | Business name, logo, address, time zone, active services (name, description, duration, price), and customer-facing features |

- Only what a customer needs is returned. Unknown business (or malformed slug) → `404`; the slug is case-insensitive.

**Booking app** (`apps/booking/src`):

- **Layout:** mobile-first page with a header (business name, logo when `branding.custom` is on, language switcher), the step content, and a footer pinned to the bottom for the main button.
- **Step header:** "Step 1 of 5", a 5-part progress bar, the step title, and a Back button from step 2 on.
- **Step 1, Select a service:** one card per service (name, description, duration such as "1 h 30 min", price such as "Rs 1,500", "Free" for 0), selectable like radio buttons; Continue unlocks once a service is chosen. Step 2 shows the chosen service and a placeholder until B2.
- **States:** loading, "Booking page not found" (404), "Something went wrong" with Try again (network or server error), and "no services to book online yet".
- **English and Urdu:** all text in `src/i18n/messages.ts`, with a test that every Urdu text exists and keeps the same `{placeholders}`. The language comes from `?lang=ur` in the link, then the customer's earlier choice on that device, then the browser's language, then English. Urdu switches the page to right-to-left (`<html dir="rtl">`) with the Noto Nastaliq Urdu font. Text the business entered (names, descriptions) is wrapped in `<bdi>`, so English names on the Urdu page keep their punctuation in place.
- **Feature flags:** the page's `features` feed `FeaturesProvider`, ready for the reminder choices in B3.
- **Page title** per business ("Demo Health & Beauty · Book an appointment").

**Decisions:**

- **No router yet.** There's one route (`/b/:slug`), and the steps are state inside `BookingPage`, which also keeps earlier choices when going back. A router comes with the manage-booking page in B4, which adds a second route.
- **WhatsApp link previews** (business name and logo in the preview) need tags in server-rendered HTML, which this single-page app doesn't have. Deferred to L1: the API can serve a tiny HTML page with those tags for `/b/:slug`.
- **Custom colours** wait until the dashboard can set them (D2); the logo is shown already when `branding.custom` is on.
- **Urdu texts** were written by Claude; have a native speaker review them before launch.

**Tests:** 14 in the booking app: price and duration formatting, language detection, translations complete in both languages, the link's slug, and the service step rendered in English and Urdu. Also checked in a real browser at phone size against the running API: both languages, right-to-left layout, choosing a service, Continue and Back (the choice is kept), the language remembered after a reload, the not-found page, and the error page recovering with Try again.

**Done when:** the demo business's link shows its services on a phone screen, in English and Urdu. ✅

## B2: Date and time ✅ done

**API**

| Endpoint                                              | Purpose                                                                                                                          |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `GET /public/b/:slug/slots?serviceId=…&from=…&days=7` | Start times per day in the business's time zone, each with `isAvailable`; days marked `isClosed` when there are no opening hours |

- Uses the slot engine from C2: opening hours (breaks are gaps between intervals) − time off − booked and held slots, in 15-minute steps, at least 1 hour ahead.
- `from` defaults to today in the business's time zone; `days` is 1–14 (the app asks for 7).
- Taken times are included with `isAvailable: false`, so the app can cross them out.
- A service of another business, or one that doesn't exist, is a `404`; a malformed query is a `400`.
- Contract (`slotsQuery`, `slotsResponse`) in `packages/shared/src/slots.ts`.

**Booking app**

- **Step 2, Date and time:** a summary of the chosen service, then the next 7 days as a scrollable strip ("Today", "Tomorrow", then weekday and date), each with how many times are free, "Closed", or "No times left". The first day with free times is selected by default.
- The chosen day's times, grouped into **morning / afternoon / evening** in the business's time zone. Taken times are crossed out and disabled; screen readers hear "10:00 am, taken".
- **Live:** times reload every 30 seconds and whenever the customer returns to the tab. If the chosen time has been taken in the meantime, it's released, crossed out, Continue is disabled again, and the customer sees "Sorry, that time was just booked by someone else."
- Continue unlocks once a time is chosen and leads to step 3 (a placeholder showing the summary, until B3). Going back keeps the chosen day and time; choosing a different service clears them, since its length differs.
- Times are always shown in the business's time zone; if the customer's device is in another one, a note says so.
- **Urdu:** day and month names from `Intl`; times and other Latin text inside Urdu sentences are direction-isolated (`<bdi>`, `isolate()`), so "12:45 PM" doesn't turn into "PM 12:45".

**Tests:** 6 new in the API (the endpoint with real Postgres, and the engine's "open but no times left") and 10 new in the booking app (date/time formatting, morning/afternoon/evening grouping, the day strip and time list in both languages). Also checked in a browser at phone size: taken times crossed out, Continue and Back keeping the choice, the step 3 summary, Urdu, and a time booked by someone else while it was chosen.

**Done when:** slots match opening hours, breaks, days off and existing bookings for the demo business, including time-zone edges, and a time taken by someone else can't be continued with. ✅

## B3: Contact details, confirm, confirmation

**API**

| Endpoint                         | Purpose                                                                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------------- |
| `POST /public/b/:slug/holds`     | Holds the chosen slot for 10 minutes, returns a hold ID and expiry                              |
| `POST /public/holds/:id/confirm` | Name, phone, reminder channels, notes → confirmed appointment + booking reference + manage link |

- The hold uses the double-booking guard: if someone else just took the slot, `409 SLOT_TAKEN`.
- Phone numbers validated and stored in international format (+92...).
- Reminder channels accepted only if enabled for the business. A channel that isn't enabled is rejected with `403 FEATURE_DISABLED`, even if the request is sent by hand.
- The confirm response includes a **manage link** with a secret token (`/b/:slug/booking/:ref?token=...`), so the customer can manage the booking without an account.
- Rate limits on holds and confirms per IP and per phone number, to stop fake bookings filling the calendar.
- Customers are matched by phone number within the business, so repeat customers aren't duplicated.

**Booking app**

- **Step 3, Contact details:** name, phone, optional notes, and reminder channel choices (only the ones the business has: WhatsApp, SMS, call).
- **Step 4, Confirm:** summary of service, date, time, name, reminder channels and price, with "Pay at the business". A countdown for the hold; if it expires, the customer picks a time again.
- **Step 5, Confirmation:** booking reference, date and time, when and how the reminder will come, "Add to calendar" (.ics download), and the manage link.
- If the slot was taken in the meantime: a clear message and a jump back to step 2 with fresh times.

**Done when:** a full booking works on a phone; two people booking the same time gives one booking and one "just taken" message; a hand-crafted request for a disabled channel is refused.

## B4: Manage a booking

**API**

| Endpoint                                       | Purpose                                                |
| ---------------------------------------------- | ------------------------------------------------------ |
| `GET /public/bookings/:ref?token=`             | Booking details (token required)                       |
| `POST /public/bookings/:ref/cancel?token=`     | Cancel                                                 |
| `POST /public/bookings/:ref/reschedule?token=` | Move to another free slot (hold + confirm in one step) |

- Wrong or missing token → `404`, never a hint that the reference exists.
- A cut-off before the appointment for customer changes (e.g. 2 hours; a business setting later). After that, the page says to call the business.
- Changes update the dashboard immediately, and move or remove reminders.

**Booking app**

- **My booking** page: details, cancel (with confirmation), and reschedule (reusing the date & time step).

**Done when:** a customer can cancel and reschedule from the link, and the change shows in the dashboard.

## B5: WhatsApp and SMS messages

The part customers experience most. Start the provider approvals in Phase C0 so they're ready by now.

**API** (`modules/messaging/`, `modules/reminders/`, `jobs/`)

| Piece                | What it does                                                                                                                                                                                                                     |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Messaging adapters   | `whatsapp.ts`, `sms.ts`, each with the same `send()` shape. A fake adapter for development and tests logs messages instead of sending them.                                                                                      |
| Confirmation message | Sent right after a booking is confirmed, on the customer's chosen channels: reference, date, time, manage link.                                                                                                                  |
| Reminder scheduling  | On confirm: one `reminders` row per chosen channel, with `send_at` from the business's send-time setting. Rescheduling moves them; cancelling removes them.                                                                      |
| Reminder timer       | Every minute, picks due reminders (`FOR UPDATE SKIP LOCKED`), checks the channel's feature flag for that business, sends, and records the result. Disabled channel → `skipped`. Failure → retry up to 3 times with growing gaps. |
| Webhooks             | `POST /webhooks/whatsapp`, `POST /webhooks/sms`: signature-checked; update delivered/read/failed status; handle replies.                                                                                                         |
| Customer replies     | WhatsApp buttons "Confirm" / "Reschedule": Confirm marks the appointment confirmed by the customer; Reschedule sends the manage link.                                                                                            |
| Sending hours        | No messages at night (e.g. only 08:00–21:00 business time); anything due outside that waits.                                                                                                                                     |

- WhatsApp messages the business starts need templates approved by Meta, so the texts are fixed early and submitted.
- SMS is the fallback for customers without WhatsApp; it includes the manage link instead of reply buttons.

**Booking app**

- The confirmation screen states exactly when the reminder will arrive and on which channels.

**Done when:** **pilot with one real business (MVP)**, together with dashboard phases D1–D4. Real customers get confirmations and reminders; replies show in the dashboard.

## B6: Voice-call reminders

Behind the `reminders.voice` feature: on for every client by default, and can be switched off per client (e.g. one that doesn't want call costs).

**API**

| Piece           | What it does                                                                                         |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| Voice adapter   | `voice.ts`, same `send()` shape: places an outbound call that plays a recorded Urdu message.         |
| Keypad handling | Webhook for the key pressed: 1 = confirm, 2 = reschedule (sends the manage link by SMS or WhatsApp). |
| Retries         | Unanswered calls retried (e.g. 2 more times, 1 hour apart), within sending hours.                    |
| Cost limit      | A maximum number of calls per business per month, so a mistake can't run up a bill.                  |

**Booking app**

- "Phone call" shown as a reminder choice only when the feature is on for the business.

**Done when:** a test customer receives the Urdu call, pressing 1 confirms in the dashboard, and businesses without the feature can't request calls.

---

## Testing for this track

- Slot engine and booking rules: unit tests with the edge cases (breaks, days off, durations that don't fit, time zones).
- Double-booking: two simultaneous confirms on one slot against real Postgres → one success, one `409`.
- Public endpoints: wrong slug, wrong token, expired hold, rate limits, disabled reminder channels.
- Reminder timer: due reminders sent once even if two timers run; disabled channel skipped; retries stop after 3.
- Booking app: the full 5-step flow on a mobile screen size, and the "slot just taken" path.

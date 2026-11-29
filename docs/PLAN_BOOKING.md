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
| B4 ✅ | View, cancel or reschedule their booking from a link                           | 1     |
| B5    | Get a WhatsApp/SMS confirmation and a reminder the day before, and reply to it | 2.5   |
| B6    | Get an automated Urdu voice-call reminder (clients with the feature)           | 2     |
| B7    | (Later, after Meta approval) Book entirely inside a WhatsApp chat              | 2     |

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

- **No router yet.** There's one route (`/b/:slug`), and the steps are state inside `BookingPage`, which also keeps earlier choices when going back. **Decision in B4:** still none; `App.tsx` picks between the two pages (`/b/:slug` and `/m/:ref`) by path.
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
- Continue unlocks once a time is chosen and leads to step 3. Going back keeps the chosen day and time; choosing a different service clears them, since its length differs.
- Times are always shown in the business's time zone; if the customer's device is in another one, a note says so.
- **Urdu:** day and month names from `Intl`; times and other Latin text inside Urdu sentences are direction-isolated (`<bdi>`, `isolate()`), so "12:45 PM" doesn't turn into "PM 12:45".

**Tests:** 6 new in the API (the endpoint with real Postgres, and the engine's "open but no times left") and 10 new in the booking app (date/time formatting, morning/afternoon/evening grouping, the day strip and time list in both languages). Also checked in a browser at phone size: taken times crossed out, Continue and Back keeping the choice, the step 3 summary, Urdu, and a time booked by someone else while it was chosen.

**Done when:** slots match opening hours, breaks, days off and existing bookings for the demo business, including time-zone edges, and a time taken by someone else can't be continued with. ✅

## B3: Contact details, confirm, confirmation ✅ done

**API**

| Endpoint                                     | Purpose                                                                                                          |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `POST /public/b/:slug/holds`                 | Holds the chosen time for 10 minutes; returns the hold ID, times, `expiresAt` and `expiresInSeconds`             |
| `DELETE /public/b/:slug/holds/:holdId`       | Lets go of a hold early (customer went back to pick another time), so others can book it at once. Safe to repeat |
| `POST /public/b/:slug/holds/:holdId/confirm` | Name, phone, reminder channels, optional note → confirmed booking with reference and manage token                |

- The hold uses the double-booking guard: if someone else just took the time, `409 SLOT_TAKEN`; a time that isn't a slot is `409 SLOT_UNAVAILABLE`. Confirming an expired hold is `409 HOLD_EXPIRED`.
- Holds and confirms go through the business's slug, so one business can't confirm or release another's hold (`404`).
- Phone numbers are accepted as people type them ("0300 1234567", "+92 300…") and stored as `+923001234567`. The same `normalizePhone` now lives in `packages/shared`, so the app and the API apply the same rule.
- Each reminder channel must be switched on for the business; otherwise `403 FEATURE_DISABLED`, even for a request sent by hand. The hold stays, so the customer can confirm with another choice.
- **Rate limits** (`429 RATE_LIMITED` with `Retry-After`): 30 holds per 10 minutes per IP; 10 confirms per 10 minutes per IP; 5 confirms per hour per phone number per business. Kept in memory in the API process, which is enough for one server; with several servers each counts separately.
- Customers are matched by phone number within the business, so repeat customers aren't duplicated (from C2).
- CORS now allows `DELETE`, `PUT` and `PATCH` (the plugin's default was only GET, HEAD and POST), found by the browser test.
- Contracts in `packages/shared/src/booking.ts` (`holdRequest`, `holdResponse`, `confirmRequest`, `confirmResponse`) and `reminders.ts` (`REMINDER_CHANNELS`, the channel → feature mapping, `enabledReminderChannels`).

**Booking app**

- **Step 2 → 3:** Continue holds the time ("Reserving…"). If it was just taken, the customer stays on step 2 with the "just booked by someone else" message and fresh times.
- **Step 3, Contact details:** name, mobile number (left to right on the Urdu page too), reminder choices, optional note (up to 500 characters). Only the channels the business has switched on are shown, the first one ticked; with none on, the choice isn't shown at all. Errors show after the first Continue, focus moves to the first one, and they clear as the customer fixes them.
- **Step 4, Confirm:** service, date and time, price, name and number, reminders, note, and "Pay at the business: nothing to pay now".
- **Hold countdown** above the button on steps 3 and 4 ("Time reserved for you: 9:41"), counted from what the API returned rather than the device's clock, amber under 2 minutes. When it runs out, or the API says `HOLD_EXPIRED`, the customer goes back to step 2 with a message; their time stays selected (one tap to reserve it again, if it's still free) and what they typed is kept.
- **Going back** from step 3 to step 2 releases the hold first, so the time shows as free and stays selected.
- **Step 5, Confirmation:** the booking reference in large type, the summary, how and where the reminder will come ("by WhatsApp and SMS on 0300 1234567", or a note to remember the time if they chose none), "Add to calendar" (an `.ics` file in UTC, with the reference and the business address) and "Book another appointment" (keeps the name and number).
- **Manage link:** the confirm response already carries the manage token; the link appears on step 5 in B4, together with the page it opens.
- A customer who closes the page mid-booking leaves a hold that runs out after 10 minutes on its own.
- API calls in `services/booking.service.ts` (`holdTime`, `releaseHold`, `confirmBooking`), helpers in `utils/` (`ics.ts`, `formatPhone`, `formatList`, `formatCountdown`).

**Tests:** 11 new in the API (the three endpoints against real Postgres: hold, taken, off-grid, release, confirm with normalised phone and channels, disabled channel, validation, expired and already-confirmed holds, another business's hold, rate limits, CORS methods) and 17 new in the booking app (steps 3–5 and the hold timer in both languages, only enabled channels offered, contact-details rules, `.ics` building including Urdu line folding, phone and list formatting). Also run in a browser at phone size in English and Urdu: the whole booking, empty-form errors, going back, someone else taking the time first, the hold running out on the device and on the server, the calendar download, and the features CLI switching channels off. The phone-number tests moved to `packages/shared` with the function.

**Done when:** a full booking works on a phone; two people booking the same time gives one booking and one "just taken" message; a hand-crafted request for a disabled channel is refused. ✅

## B4: Manage a booking ✅ done

**API** (no login: the link's secret token is the key)

| Endpoint                                       | Purpose                                                                     |
| ---------------------------------------------- | --------------------------------------------------------------------------- |
| `GET /public/bookings/:ref?token=`             | The booking, the business, and until when the customer can change it        |
| `GET /public/bookings/:ref/slots?token=`       | Free times to move to, with the booking's own time counted as free          |
| `POST /public/bookings/:ref/cancel?token=`     | Cancel                                                                      |
| `POST /public/bookings/:ref/reschedule?token=` | Move to another free time in one step (no hold needed: the booking is kept) |

- **Every failure is the same `404 Booking not found`**: unknown reference, wrong or missing token, or a booking made in the dashboard (which has no link until B5). Tokens are compared as hashes in constant time. All four routes are rate-limited per IP (120 per 10 minutes, plenty for a customer, too few to guess links).
- References are accepted however they're typed (`k7p 4qx`).
- **Cut-off: 2 hours before** (`CUSTOMER_CHANGE_CUTOFF_MINUTES` in `@appt/shared`). After that, cancel and reschedule are `409 CHANGE_TOO_LATE`, and the page says to call the business. Moving keeps the customers' hour of notice, like a new booking. A business setting can come later.
- Same booking service as the booking app and the dashboard, so the double-booking guard applies, and every change is in the history as done by the customer; the dashboard shows "Moved … by the customer" and "Cancelled by the customer" at once.
- Cancelling cancels any scheduled reminders. **Still to do in B5:** move reminders with a rescheduled booking, and message the business or customer about changes.

**Booking app**

- **Manage link** `/m/<ref>?t=<token>`, short because it will go out by SMS. Shown on the confirmation with "Copy link" and the 2-hour rule, and added to the calendar file.
- **My booking** page: status, service, date and time, reference, name and number, reminders, address, a call link, and "You can change or cancel online until …". After the cut-off it says to call the business; once passed or cancelled it says so, and a cancelled booking offers "Book another time".
- **Cancel** asks first ("Your time will be given to someone else"), with "Keep my booking" to go back.
- **Change time** reuses the date and time step (now given its free times and heading by the page, so booking and moving share it). The current time stays booked until the new one is confirmed. If someone takes the chosen time meanwhile, the customer is told and the times refresh.
- English and Urdu throughout.

**Tests:** 11 new in the API (details, typed references, the same 404 for every bad link, cancel and its history, reschedule onto free, taken and closed times, own-time slots, the cut-off and the hour of notice, the rate limit) and 11 new in the booking app (manage links, the confirmation's link, the My booking details for upcoming, too-late, passed and cancelled bookings, the cancel question, Urdu). Also checked in a browser at phone size with the dashboard alongside (25 checks): book, open the link, move (including a time taken meanwhile), see it in the dashboard's history, keep and then cancel, a wrong link, the cut-off with the call link, and Urdu.

**Done when:** a customer can cancel and reschedule from the link, and the change shows in the dashboard. ✅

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

## B7 (later): Booking inside WhatsApp

A second way in for customers who would rather not open a link: they message the business on WhatsApp and book without leaving the chat. The booking link stays the main way to book; this sits beside it, behind the `booking.whatsapp` feature.

**Starts after:** Meta has approved the WhatsApp Business account and B5 is done. B5 builds the WhatsApp adapter, the webhook and its signature check, which this phase reuses rather than builds twice.

**How the customer books**

- They tap a `wa.me/<number>?text=…` link or scan a QR code, which opens the chat with a prefilled first message (for example "Book"). Their message opens WhatsApp's customer service window, so the replies need no approved template.
- The booking itself is a **WhatsApp Flow**: a form inside WhatsApp with screens for service → date and time → name → confirm. Free times are fetched live from the API as the customer moves through it.
- The customer's phone number comes from WhatsApp, so it isn't asked for.
- Fallback for phones whose WhatsApp can't show Flows: interactive list messages (services, then days, then times) and a "Confirm" button.

**API** (`modules/whatsapp-booking/`)

| Piece              | What it does                                                                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Incoming messages  | The B5 webhook routes a customer's first message to the business that owns the number and replies with the booking Flow (or the list fallback). |
| Flow data endpoint | Meta's encrypted Flow data exchange: returns services, days and free times from the slot engine; places a hold when a time is chosen.           |
| Confirm            | `confirmHold` from the booking service, exactly as the booking app does: same double-booking guard, reference, manage link and history entry.   |
| Confirmation       | The B5 confirmation message with reference and manage link; reminders scheduled as for any booking (WhatsApp chosen by default).                |
| Language           | English or Urdu, from the business's message-language setting, with an option in the Flow to switch.                                            |
| Feature check      | `booking.whatsapp` off for a business → its number answers with the booking link instead of the Flow.                                           |

**Things to decide before building**

- **One number per client or one shared number.** A number per client shows their own name in WhatsApp but needs each client's number registered on the API; a shared number is simpler but the customer must say which business (e.g. the business slug in the prefilled text).
- **Message costs.** Since 1 October 2026 Meta charges for every message in the service window, not only templates. A Flow keeps a booking to about 2–3 messages instead of 5–8 for a chat with buttons. Track messages per business so the cost can be passed on.

**Dashboard**

- Bookings made in WhatsApp show the source "WhatsApp" in the schedule and history.
- The booking-link page also shows the WhatsApp link and its QR code when the feature is on and a number is connected.

**Done when:** a test customer books from a WhatsApp chat, the booking appears in the dashboard with source WhatsApp, a taken time is refused like on the web, and a business with `booking.whatsapp` off gets the booking link instead.

---

## Testing for this track

- Slot engine and booking rules: unit tests with the edge cases (breaks, days off, durations that don't fit, time zones).
- Double-booking: two simultaneous confirms on one slot against real Postgres → one success, one `409`.
- Public endpoints: wrong slug, wrong token, expired hold, rate limits, disabled reminder channels.
- Reminder timer: due reminders sent once even if two timers run; disabled channel skipped; retries stop after 3.
- Booking app: the full 5-step flow on a mobile screen size, and the "slot just taken" path.

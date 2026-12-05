# Feature flags

The app is sold to several clients. Every client gets the whole system, and individual features can be switched off (or back on) per client. For example: Client A has online payments, Client B has them switched off.

Feature flags do this from the database, without changing code or redeploying. Built in phase C3 of [PLAN.md](./PLAN.md).

## Rules

- A flag is a plain **on/off** per client. There are no plans, bundles, tiers or expiry dates: a setting stays as it is until someone changes it.
- **Every feature is on by default.** A client only has a stored setting for a feature that was switched off (or explicitly switched back on).
- A change applies on the **very next request**, from any server or the CLI. Nothing is cached.
- One central mechanism, used the same way everywhere. **No client-specific `if`s** in the code.
- The **API is the authority**. The frontend hides UI for disabled features, but only for a good user experience. The API rejects the request either way.
- A feature the code knows but the database doesn't, or flags that can't be loaded, count as **off** (fail closed).

## How a flag is decided

For one business and one feature:

```
1. Feature not in the database               → off
2. The business has its own setting          → that setting
3. Otherwise                                 → the feature's default (on)
```

|          | Own settings                          | Gets `payments`? | Gets `reminders.voice`? |
| -------- | ------------------------------------- | ---------------- | ----------------------- |
| Client A | none                                  | Yes              | Yes                     |
| Client B | `payments` off                        | No               | Yes                     |
| Client C | `payments` off, `reminders.voice` off | No               | No                      |

## Database schema

Migration: `apps/api/src/db/migrations/20261126162949_create_feature_flags.ts`. It also inserts the initial features, so every environment has them.

```sql
-- Every feature the product knows about. One row per key in the code registry.
features            key (PK, e.g. 'payments', 'reminders.voice'), description,
                    default_enabled (true), created_at

-- A business's own on/off setting for a feature, replacing the default.
business_features   business_id → businesses, feature_key → features, enabled,
                    updated_by → users, updated_at          (PK: business_id, feature_key)

-- Who switched what, for support questions. Kept if the business is deleted.
feature_audit_log   id, business_id, feature_key, old_value, new_value (null = no own setting),
                    changed_by → users, changed_via ('cli', later 'dashboard'), created_at
```

The foreign key to `features(key)` means a typo in a feature key can't be saved. Adding a feature later needs only a new row, not schema changes.

## Feature keys in code

The list of features is defined once, in `packages/shared/src/features.ts`, so the API and both apps use the same typed keys:

```ts
export const FeatureKeys = {
  remindersWhatsapp: 'reminders.whatsapp',
  remindersSms: 'reminders.sms',
  remindersVoice: 'reminders.voice',
  payments: 'payments',
  multipleStaff: 'staff.multiple',
  customBranding: 'branding.custom',
} as const;

export type FeatureKey = (typeof FeatureKeys)[keyof typeof FeatureKeys];
```

It also exports `ALL_FEATURE_KEYS`, a Zod `featureKey` schema, `isFeatureKey()`, and `CUSTOMER_FACING_FEATURES` (the ones the booking app is told about).

- The code says which features **exist**. The database says which are **on** for each client.
- **Adding a feature:** add the key to `FeatureKeys`, and add a migration that inserts its row into `features`. Feature keys are never renamed.
- **Removing a feature:** remove its code and its key, then delete its rows in a migration.
- At startup, the API checks that every key in `FeatureKeys` has a row in `features`, and logs a warning for any that's missing. A missing row is still treated as off, so nothing breaks; the warning just catches a forgotten migration.

## Backend

All feature checks go through one module: `apps/api/src/modules/features/`.

```
feature-rules.ts         the decision rules (pure function, unit-tested)
features.repository.ts   loads every feature with the business's own setting (one query)
features.service.ts      checks, switching on/off with audit, startup check
features.guard.ts        requireFeature() for routes
```

### Service

The app creates one feature service and makes it available as `app.features` (and `request.server.features` in hooks):

```ts
app.features.getEnabledFeatures(businessId): Promise<Set<FeatureKey>>
app.features.isFeatureEnabled(businessId, key): Promise<boolean>
app.features.assertFeatureEnabled(businessId, key): Promise<void>   // throws AppError(403, FEATURE_DISABLED)
app.features.getFeatureDecisions(businessId)   // every feature with its value and where it came from
app.features.setFeature({ businessId, featureKey, enabled, changedBy })
app.features.resetFeature({ businessId, featureKey, changedBy })     // back to the default
```

- **One small query** per check loads every feature with the business's own setting. `decideFeatures()` in `feature-rules.ts` applies the rules in TypeScript, where they're easy to test.
- **No cache:** every check reads the database, so a change applies on the next request everywhere. At this app's size the query is cheap.
- **Fail closed:** if loading the flags fails (e.g. the database is down), every feature is off for that request, and the error is logged.
- **Every change** runs in a transaction with its `feature_audit_log` row. A change that changes nothing (switching off a feature that's already off) isn't recorded.

### Protecting routes

Every request has `request.business`, the business it's for, set by the route's tenant resolution: `resolveBusinessFromSlug` for public booking routes (from the link's slug), and the login session for dashboard routes (phase D1). The guard runs after it:

```ts
app.post(
  '/public/b/:slug/holds/:id/pay',
  { preHandler: [resolveBusinessFromSlug, requireFeature(FeatureKeys.payments)] },
  async (request) => { ... },
);
```

- If the feature is off: `403 { "error": { "code": "FEATURE_DISABLED", ... } }`.
- If a guarded route forgot to resolve a business, the request fails with a 500. That's a programming mistake, so it should be loud.
- Routes are always registered; the check happens per request, because the answer depends on the business.
- The business is never taken from the request body.

### Background work and services

Anything not triggered by an HTTP request checks the flag itself, before doing the work:

- Messages (phase B5a) go out on WhatsApp or SMS only while `reminders.whatsapp` / `reminders.sms` is on for the business, checked when each message is queued. With WhatsApp off, a customer who also chose SMS gets SMS.
- The reminder timer (phase B5b) checks `reminders.whatsapp`, `reminders.sms` and `reminders.voice` per business before sending. A reminder whose channel is off is marked `skipped`, not sent.
- Services a flagged feature changes check it too. For example, the booking service accepts only enabled reminder channels (phase B3), even if a request skips the booking app.

### Switching features

**CLI** (`apps/api/src/cli/features.ts`), for the platform owner until the admin screen exists:

```bash
npm run features -- list demo                    # every feature, on/off, and where the value comes from
npm run features -- off demo payments            # switch off for that business
npm run features -- on demo payments             # switch on
npm run features -- reset demo payments          # remove the business's own setting (back to the default: on)
```

Every change is written to `feature_audit_log` with `changed_via = 'cli'`, and applies on the API's next request.

**Admin API and screen:** the platform-admin endpoints (`GET /admin/businesses/:id/features`, `PUT /admin/businesses/:id/features/:key`) need login and the `platform_admin` role, so they come with phases D1 and D5. They call the same `setFeature` / `resetFeature`. Business owners can see which features they have, but can't change them.

## Frontend

The API tells each app which features are on:

- **Booking app:** `GET /public/b/:slug` includes `features`: the customer-facing features that are on (reminder channels, `payments`, `branding.custom`). Done.
- **Dashboard:** `GET /auth/me` will include all of the business's enabled features (phase D1).

Both apps use one shared implementation from `@appt/shared/react` (a separate entry point of the shared package, so the API never loads React):

```tsx
import { FeatureGate, FeaturesProvider, useFeature } from '@appt/shared/react';
import { FeatureKeys } from '@appt/shared';

// Once, near the root, after the features have loaded
<FeaturesProvider features={bookingPage.features}>
  <App />
</FeaturesProvider>;

// In a component
const isPaymentsEnabled = useFeature(FeatureKeys.payments);

// Or around a piece of UI
<FeatureGate feature={FeatureKeys.remindersVoice}>
  <VoiceReminderOption />
</FeatureGate>;
```

- An unknown key, or features that haven't loaded yet, count as off.
- Disabled features are hidden. `fallback` can show something else instead, when a screen needs it.
- This is for presentation only. The frontend never assumes that hiding something prevents it.
- The booking app wires this in at phase B1, the dashboard at phase D1.

## Testing

- `apps/api/test/unit/modules/features/feature-rules.test.ts`: every decision rule (default, the business's own setting both ways, missing from the database, keys the code doesn't know).
- `apps/api/test/integration/features.test.ts` (real Postgres): everything on by default, switching off / on / back to default with audit rows, changes applying on the next check, no audit row for a no-op, business isolation, failing closed, the `403 FEATURE_DISABLED` route guard, the booking page's feature list, and the startup check.
- `packages/shared/test/react/FeatureGate.test.tsx`: the React helpers, including "off without a provider".

## The owner's reminder switches

Within the reminder channels the platform allows a client, the business owner chooses which to offer on the dashboard's Reminders page (`businesses.reminder_channels`, phase D4; voice starts off). A channel is offered only when the platform's flag **and** the owner's switch are on. The flags stay the platform's decision: an owner can never switch on a channel the platform has off. `apps/api/src/modules/reminders/reminder-channels.ts` combines the two, and everything customer-facing asks it.

## Features

| Key                  | What it covers                                     | Default |
| -------------------- | -------------------------------------------------- | ------- |
| `reminders.whatsapp` | WhatsApp confirmations and reminders               | on      |
| `reminders.sms`      | SMS confirmations and reminders                    | on      |
| `reminders.voice`    | Automated voice-call reminders                     | on      |
| `payments`           | Online payment at booking (built in a later phase) | on      |
| `staff.multiple`     | Several staff calendars per business (later)       | on      |
| `branding.custom`    | Own logo and colours on the booking page           | on      |
| `booking.whatsapp`   | Booking inside a WhatsApp chat (B7, later)         | on      |

A flag for a feature that isn't built yet (payments, multiple staff, WhatsApp booking) has no effect until that feature exists. When it's built, it checks its flag from day one. `booking.whatsapp` isn't in the database yet: B7's migration adds it, with `FeatureKeys` in `packages/shared`.

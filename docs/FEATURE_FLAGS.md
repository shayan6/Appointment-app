# Feature flags

The app is sold to several clients, and each client can have a different set of features. One client takes online payments, another doesn't, a third has payments plus premium features. Feature flags turn features on and off per client, from the database, without changing code or redeploying.

This document is the design. It's built in phase C3 of [PLAN.md](./PLAN.md).

## Goals

- Feature settings live in the **database**, per client.
- Turning a feature on or off for a client needs **no code change and no redeploy**.
- One central mechanism, used the same way everywhere. **No client-specific `if`s** in the code.
- The **API is the authority**. The frontend hides UI for disabled features, but that's only for a good user experience. The API rejects the request either way.
- A missing, unknown or misconfigured flag counts as **off** (fail closed).
- Adding feature number 30, or client number 300, works the same as adding the first.

## Concepts

| Term         | Meaning                                                                                                                                                                                                                                                        |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Tenant**   | One client. In this app a tenant is a row in `businesses`: each client is one business with its own booking link, dashboard, services and customers. All business data already carries `business_id`.                                                          |
| **Feature**  | Something that can be switched on or off, identified by a key such as `payments` or `reminders.voice`.                                                                                                                                                         |
| **Plan**     | A named bundle of features, such as _Basic_, _Standard_ or _Premium_. Each tenant is on one plan. Plans keep configuration manageable as the number of clients grows: you set up a plan once and assign it, instead of ticking every feature for every client. |
| **Override** | A per-tenant exception to its plan, e.g. Client A is on _Basic_ but also gets `payments`.                                                                                                                                                                      |

## How a flag is decided

For a given tenant and feature, the first rule that applies wins:

```
1. Feature not in the code registry, or archived          → OFF
2. Tenant has an override for it                          → the override's value
3. Tenant's plan includes it                              → the plan's value
4. Otherwise                                              → the feature's default (default_enabled)
5. Anything missing or failing along the way              → OFF
```

**Example:**

|          | Plan                      | Overrides     | Gets `payments`? | Gets `reminders.voice`? |
| -------- | ------------------------- | ------------- | ---------------- | ----------------------- |
| Client A | Standard (has payments)   | –             | Yes              | No                      |
| Client B | Basic (no payments)       | –             | No               | No                      |
| Client C | Premium (payments, voice) | –             | Yes              | Yes                     |
| Client D | Basic                     | `payments` on | Yes (override)   | No                      |

## Database schema

```sql
-- Every feature the product knows about. One row per key in the code registry.
CREATE TABLE features (
  key              text PRIMARY KEY,                -- 'payments', 'reminders.voice'
  description      text NOT NULL,
  default_enabled  boolean NOT NULL DEFAULT false,  -- used when neither plan nor override says
  archived_at      timestamptz,                     -- retired features: always OFF
  created_at       timestamptz NOT NULL DEFAULT now()
);

-- Named bundles of features.
CREATE TABLE plans (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key         text NOT NULL UNIQUE,                 -- 'basic', 'standard', 'premium'
  name        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE plan_features (
  plan_id      uuid NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  feature_key  text NOT NULL REFERENCES features(key),
  enabled      boolean NOT NULL DEFAULT true,
  PRIMARY KEY (plan_id, feature_key)
);

-- Each tenant (business) is on one plan.
ALTER TABLE businesses ADD COLUMN plan_id uuid REFERENCES plans(id);

-- Per-tenant exceptions to the plan.
CREATE TABLE business_features (
  business_id  uuid NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  feature_key  text NOT NULL REFERENCES features(key),
  enabled      boolean NOT NULL,
  reason       text,                                -- "trial until March", "custom deal"
  updated_by   uuid REFERENCES users(id),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id, feature_key)
);

-- Who changed what, for support and billing questions.
CREATE TABLE feature_audit_log (
  id           bigserial PRIMARY KEY,
  business_id  uuid REFERENCES businesses(id) ON DELETE SET NULL,
  plan_id      uuid REFERENCES plans(id) ON DELETE SET NULL,
  feature_key  text NOT NULL,
  old_value    boolean,                             -- null = no override before
  new_value    boolean,                             -- null = override removed
  changed_by   uuid REFERENCES users(id),
  changed_at   timestamptz NOT NULL DEFAULT now()
);
```

Foreign keys to `features(key)` mean a typo in a feature key can't be saved. Adding a feature later needs only new rows, not schema changes.

**Possible later addition:** if a feature needs per-client settings rather than just on/off (e.g. "voice calls: max 200 per month"), add a `config jsonb` column to `plan_features` and `business_features`, validated by a Zod schema per feature. Don't add it before a feature needs it.

## Feature keys in code

The list of features is defined once, in `packages/shared/src/features.ts`, so the API and both apps use the same typed keys:

```ts
export const FeatureKeys = {
  payments: 'payments',
  remindersWhatsapp: 'reminders.whatsapp',
  remindersSms: 'reminders.sms',
  remindersVoice: 'reminders.voice',
  multipleStaff: 'staff.multiple',
  customBranding: 'branding.custom',
} as const;

export type FeatureKey = (typeof FeatureKeys)[keyof typeof FeatureKeys];
```

- The code registry says which features **exist**. The database says who **has** them.
- **Adding a feature:** add the key to `FeatureKeys`, and add a migration that inserts its row into `features` (with `default_enabled = false`) and into the right plans. Feature keys are never renamed. To retire one, set `archived_at`, then remove the code.
- At startup, the API checks that every key in `FeatureKeys` has a row in `features`, and logs a warning for any that's missing. A missing row is still treated as OFF, so nothing breaks; the warning just catches a forgotten migration.

## Backend

All feature checks go through one module: `apps/api/src/modules/features/`.

```
features.repository.ts   loads plan + overrides + defaults for a business (one query)
features.service.ts      resolution rules (above), in-memory cache, change + audit
features.guard.ts        requireFeature() for routes
features.routes.ts       platform-admin endpoints to view and change flags
```

### Service

```ts
getEnabledFeatures(businessId): Promise<Set<FeatureKey>>
isFeatureEnabled(businessId, key): Promise<boolean>
assertFeatureEnabled(businessId, key): Promise<void>   // throws AppError(403, FEATURE_DISABLED)
```

- **One query per business** loads its plan's features, its overrides and the feature defaults. The service applies the resolution rules in TypeScript, where they're easy to unit-test.
- **Cache:** results are kept in memory per business for 60 seconds. The service clears a business's entry as soon as one of its flags is changed through the API, so changes show up immediately on the same server. With more than one API server, other servers pick up the change within 60 seconds. At this app's size, that's enough; no Redis needed.
- If loading the flags fails (e.g. the database is down), the result is **all features off** for that request, and the error is logged.

### Protecting routes

Routes for a flagged feature declare it, and the guard runs before the handler:

```ts
export async function paymentRoutes(app: FastifyInstance) {
  app.addHook('preHandler', requireFeature(FeatureKeys.payments));

  app.post('/public/holds/:id/pay', async (request) => { ... });
}
```

- The guard reads the tenant from the request: from the logged-in session for dashboard routes, or from the booking link's slug for public routes. It never takes the tenant from the request body.
- If the feature is off, the response is `403 { "error": { "code": "FEATURE_DISABLED", ... } }`.
- Routes are always registered; the check happens per request, because the answer depends on the tenant.

### Background work and services

Anything not triggered by an HTTP request checks the flag itself, before doing the work:

- The reminder timer checks `reminders.voice` before placing a call and `reminders.sms` before sending an SMS, per business. A reminder whose channel has been disabled is marked `skipped` instead of sent.
- Services that a flagged feature changes check it too. For example, the booking service accepts `paymentMode: 'online'` only when `payments` is on, even if a request somehow skips the payment route.

### Changing flags

- **Phase C3:** a CLI script for the platform owner (you), e.g. `npm run features -- set <business-slug> payments on`, and `npm run features -- plan <business-slug> premium`. Each change writes to `feature_audit_log` and clears the cache.
- **Later (phase D5):** a small platform-admin screen, behind a `platform_admin` role that business owners never have. Business owners can see which features they have, but can't change them.

## Frontend

The API tells each app which features are on:

- **Dashboard:** `GET /auth/me` includes `features: FeatureKey[]` for the logged-in business.
- **Booking app:** `GET /public/b/:slug` includes the features that affect customers (e.g. `payments`, so the confirm step knows whether to offer online payment).

Both apps use the same small helpers:

```tsx
// Load the list once, near the root of the app
<FeaturesProvider features={me.features}>
  <App />
</FeaturesProvider>;

// Check in a component
const isPaymentsEnabled = useFeature(FeatureKeys.payments);

// Or wrap a piece of UI
<FeatureGate feature={FeatureKeys.payments}>
  <PayOnlineButton />
</FeatureGate>;
```

- An unknown key, or a list that hasn't loaded yet, counts as off.
- Disabled features are hidden, not shown greyed out, unless the product decides otherwise (e.g. an "Upgrade to Premium" hint).
- This is for presentation only. The frontend never assumes that hiding something prevents it.

## Testing

- **Resolution rules:** unit tests for every row of the decision list: override beats plan, plan beats default, archived is off, unknown key is off, a load failure is off.
- **Guard:** route tests showing `403 FEATURE_DISABLED` for a business without the feature, and success for one with it.
- **Tenant isolation:** a test showing one business's override doesn't affect another business.
- **Background work:** a test that a disabled channel's reminder is skipped, not sent.

## Initial features and plans

| Key                  | What it covers                           | Default |
| -------------------- | ---------------------------------------- | ------- |
| `reminders.whatsapp` | WhatsApp confirmations and reminders     | on      |
| `reminders.sms`      | SMS confirmations and reminders          | on      |
| `reminders.voice`    | Automated voice-call reminders           | off     |
| `payments`           | Online payment at booking (future phase) | off     |
| `staff.multiple`     | Several staff calendars per business     | off     |
| `branding.custom`    | Own logo and colours on the booking page | off     |

| Plan     | Features                                                    |
| -------- | ----------------------------------------------------------- |
| Basic    | WhatsApp + SMS reminders                                    |
| Standard | Basic + payments                                            |
| Premium  | Standard + voice reminders, multiple staff, custom branding |

The plan names and bundles are a starting point, and can be changed in the database at any time.

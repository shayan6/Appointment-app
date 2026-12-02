import { z } from 'zod';

/**
 * The API's settings, read from environment variables. Kept apart from env.ts,
 * which reads and checks them at startup, so the rules can be tested.
 */
const fields = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().url(),
  PORT: z.coerce.number().int().default(4000),
  // '::' listens on IPv6 and IPv4. Browsers try localhost as IPv6 (::1) first, so an IPv4-only
  // API can be hidden by another program on the same port. Use 0.0.0.0 where IPv6 is off.
  HOST: z.string().default('::'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:3000,http://localhost:5173')
    .transform((v) =>
      v
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  // Demo server only (deploy/): lets `npm run db:seed` reset the demo business in production.
  DEMO_SEED_ALLOWED: z.enum(['yes', 'no']).default('no'),
  // The demo owner's password. Set your own on a demo server, which anyone with the link can reach.
  DEMO_OWNER_PASSWORD: z.string().min(8).default('demo-password'),

  // Messages to customers (phase B5a). Where the booking app runs, for the manage links in them.
  BOOKING_APP_URL: z.string().url().default('http://localhost:3000'),
  // 'fake' logs messages instead of sending them. 'cloud-api' sends through Meta's WhatsApp Cloud API.
  WHATSAPP_PROVIDER: z.enum(['fake', 'cloud-api']).default('fake'),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_API_VERSION: z.string().default('v23.0'),
  // Only 'fake' until an SMS provider is chosen.
  SMS_PROVIDER: z.enum(['fake']).default('fake'),
});

export const envSchema = fields.refine(
  (v) =>
    v.WHATSAPP_PROVIDER !== 'cloud-api' ||
    Boolean(v.WHATSAPP_PHONE_NUMBER_ID && v.WHATSAPP_ACCESS_TOKEN),
  {
    message: 'WHATSAPP_PROVIDER=cloud-api needs WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN',
    path: ['WHATSAPP_PROVIDER'],
  },
);

import { describe, expect, it } from 'vitest';
import { envSchema } from '../../src/env-schema.js';

const minimal = { DATABASE_URL: 'postgres://appt:appt@localhost:5432/appt' };

describe('message settings', () => {
  it('logs messages instead of sending them unless told otherwise', () => {
    const env = envSchema.parse(minimal);
    expect(env).toMatchObject({
      WHATSAPP_PROVIDER: 'fake',
      SMS_PROVIDER: 'fake',
      BOOKING_APP_URL: 'http://localhost:3000',
      WHATSAPP_API_VERSION: 'v23.0',
    });
  });

  it('refuses to start the WhatsApp Cloud API without its number id and access token', () => {
    const result = envSchema.safeParse({ ...minimal, WHATSAPP_PROVIDER: 'cloud-api' });
    expect(result.success).toBe(false);
    expect(result.error?.flatten().fieldErrors.WHATSAPP_PROVIDER?.[0]).toMatch(
      /WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN/,
    );

    const tokenOnly = { ...minimal, WHATSAPP_PROVIDER: 'cloud-api', WHATSAPP_ACCESS_TOKEN: 't' };
    expect(envSchema.safeParse(tokenOnly).success).toBe(false);
  });

  it('accepts the WhatsApp Cloud API when both are set', () => {
    const env = envSchema.parse({
      ...minimal,
      WHATSAPP_PROVIDER: 'cloud-api',
      WHATSAPP_PHONE_NUMBER_ID: '1234567890',
      WHATSAPP_ACCESS_TOKEN: 'secret',
    });
    expect(env.WHATSAPP_PROVIDER).toBe('cloud-api');
  });

  it('refuses an unknown provider and a booking app address that is not a URL', () => {
    expect(envSchema.safeParse({ ...minimal, WHATSAPP_PROVIDER: 'twilio' }).success).toBe(false);
    expect(envSchema.safeParse({ ...minimal, SMS_PROVIDER: 'twilio' }).success).toBe(false);
    expect(envSchema.safeParse({ ...minimal, BOOKING_APP_URL: 'book.example.pk' }).success).toBe(
      false,
    );
  });
});

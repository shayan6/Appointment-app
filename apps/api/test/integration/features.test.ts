import { afterAll, describe, expect, it } from 'vitest';
import { FeatureKeys, bookingPageResponse } from '@appt/shared';
import { env } from '../../src/env.js';
import { buildApp } from '../../src/app.js';
import { createDb, type Knex } from '../../src/db/knex.js';
import { findMissingFeatureKeys } from '../../src/modules/features/features.repository.js';
import { requireFeature } from '../../src/modules/features/features.guard.js';
import {
  createFeatureService,
  warnAboutMissingFeatures,
} from '../../src/modules/features/features.service.js';
import { resolveBusinessFromSlug } from '../../src/modules/public/public.routes.js';
import { createTestBusiness, deleteTestBusinesses } from './helpers.js';

// Runs against the real database (migrations must be applied: npm run db:migrate).
const db = createDb(env.DATABASE_URL);
const features = createFeatureService(db, { log: { error() {}, warn() {} } });
const viaTest = { via: 'test' };

afterAll(async () => {
  await deleteTestBusinesses(db);
  await db.destroy();
});

async function enabled(businessId: string): Promise<string[]> {
  return [...(await features.getEnabledFeatures(businessId))].sort();
}

describe('defaults', () => {
  it('gives every business the whole system', async () => {
    const business = await createTestBusiness(db);
    expect(await enabled(business.businessId)).toEqual([
      'branding.custom',
      'payments',
      'reminders.sms',
      'reminders.voice',
      'reminders.whatsapp',
      'staff.multiple',
    ]);
  });
});

describe('switching features per business', () => {
  it('switches off, on again, and back to the default, recording each change', async () => {
    const { businessId } = await createTestBusiness(db);

    await features.setFeature({
      businessId,
      featureKey: 'payments',
      enabled: false,
      changedBy: viaTest,
    });
    expect(await features.isFeatureEnabled(businessId, FeatureKeys.payments)).toBe(false);
    const decisions = await features.getFeatureDecisions(businessId);
    expect(decisions.find((d) => d.key === 'payments')?.source).toBe('business');
    expect(decisions.find((d) => d.key === 'reminders.sms')?.source).toBe('default');

    await features.setFeature({
      businessId,
      featureKey: 'payments',
      enabled: true,
      changedBy: viaTest,
    });
    expect(await features.isFeatureEnabled(businessId, FeatureKeys.payments)).toBe(true);

    await features.resetFeature({ businessId, featureKey: 'payments', changedBy: viaTest });
    expect(await features.isFeatureEnabled(businessId, FeatureKeys.payments)).toBe(true);
    expect(
      (await features.getFeatureDecisions(businessId)).find((d) => d.key === 'payments')?.source,
    ).toBe('default');

    const audit = await db('feature_audit_log').where({ businessId }).orderBy('id');
    expect(audit.map((a) => [a.featureKey, a.oldValue, a.newValue, a.changedVia])).toEqual([
      ['payments', null, false, 'test'],
      ['payments', false, true, 'test'],
      ['payments', true, null, 'test'],
    ]);
  });

  it('applies a change on the very next check, even when made directly in the database', async () => {
    const { businessId } = await createTestBusiness(db);
    expect(await features.isFeatureEnabled(businessId, FeatureKeys.remindersVoice)).toBe(true);
    await db('business_features').insert({
      businessId,
      featureKey: 'reminders.voice',
      enabled: false,
    });
    expect(await features.isFeatureEnabled(businessId, FeatureKeys.remindersVoice)).toBe(false);
  });

  it('does not record a change that changes nothing', async () => {
    const { businessId } = await createTestBusiness(db);
    await features.resetFeature({ businessId, featureKey: 'payments', changedBy: viaTest });
    await features.setFeature({
      businessId,
      featureKey: 'payments',
      enabled: false,
      changedBy: viaTest,
    });
    await features.setFeature({
      businessId,
      featureKey: 'payments',
      enabled: false,
      changedBy: viaTest,
    });
    expect(await db('feature_audit_log').where({ businessId })).toHaveLength(1);
  });

  it("doesn't affect other businesses", async () => {
    const mine = await createTestBusiness(db);
    const theirs = await createTestBusiness(db);
    await features.setFeature({
      businessId: mine.businessId,
      featureKey: 'payments',
      enabled: false,
      changedBy: viaTest,
    });
    expect(await enabled(mine.businessId)).not.toContain('payments');
    expect(await enabled(theirs.businessId)).toContain('payments');
  });

  it('refuses unknown features and businesses', async () => {
    const { businessId } = await createTestBusiness(db);
    await expect(
      features.setFeature({
        businessId,
        featureKey: 'payment',
        enabled: false,
        changedBy: viaTest,
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
    await expect(
      features.setFeature({
        businessId: '00000000-0000-0000-0000-000000000000',
        featureKey: 'payments',
        enabled: false,
        changedBy: viaTest,
      }),
    ).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('failing closed', () => {
  it('treats every feature as off when the flags cannot be loaded', async () => {
    const errors: unknown[] = [];
    const brokenDb = (() => {
      throw new Error('database unreachable');
    }) as unknown as Knex;
    const broken = createFeatureService(brokenDb, {
      log: { error: (...args: unknown[]) => errors.push(args), warn() {} },
    });

    expect((await broken.getEnabledFeatures('any-business')).size).toBe(0);
    await expect(
      broken.assertFeatureEnabled('any-business', FeatureKeys.remindersWhatsapp),
    ).rejects.toMatchObject({ statusCode: 403, code: 'FEATURE_DISABLED' });
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('route guard and booking page', () => {
  async function appWithPaymentRoute() {
    const app = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });
    app.get(
      '/public/b/:slug/pay-test',
      { preHandler: [resolveBusinessFromSlug, requireFeature(FeatureKeys.payments)] },
      async () => ({ ok: true }),
    );
    app.get('/no-business', { preHandler: requireFeature(FeatureKeys.payments) }, async () => ({}));
    return app;
  }

  it('allows a flagged route for a business with the feature', async () => {
    const business = await createTestBusiness(db);
    const res = await (await appWithPaymentRoute()).inject(`/public/b/${business.slug}/pay-test`);
    expect(res.statusCode).toBe(200);
  });

  it('refuses it with 403 FEATURE_DISABLED once the feature is switched off', async () => {
    const business = await createTestBusiness(db);
    await features.setFeature({
      businessId: business.businessId,
      featureKey: 'payments',
      enabled: false,
      changedBy: viaTest,
    });
    const res = await (await appWithPaymentRoute()).inject(`/public/b/${business.slug}/pay-test`);
    expect(res.statusCode).toBe(403);
    expect(res.json().error.code).toBe('FEATURE_DISABLED');
  });

  it('fails loudly if a guarded route never resolved a business', async () => {
    const res = await (await appWithPaymentRoute()).inject('/no-business');
    expect(res.statusCode).toBe(500);
  });

  it('tells the booking app which customer-facing features are on', async () => {
    const business = await createTestBusiness(db);
    // The owner offers every reminder channel, so only the platform's flags decide here.
    await db('businesses')
      .where({ id: business.businessId })
      .update({ reminderChannels: ['whatsapp', 'sms', 'voice'] });
    const app = await buildApp({ db, corsOrigins: [], logLevel: 'silent' });

    const before = bookingPageResponse.parse(
      (await app.inject(`/public/b/${business.slug}`)).json(),
    );
    expect(before.features).toEqual([
      'reminders.whatsapp',
      'reminders.sms',
      'reminders.voice',
      'payments',
      'branding.custom',
    ]);
    // Owner-side features are not sent to customers
    expect(before.features).not.toContain('staff.multiple');

    await features.setFeature({
      businessId: business.businessId,
      featureKey: 'reminders.voice',
      enabled: false,
      changedBy: viaTest,
    });
    const after = bookingPageResponse.parse(
      (await app.inject(`/public/b/${business.slug}`)).json(),
    );
    expect(after.features).not.toContain('reminders.voice');
  });
});

describe('startup check', () => {
  it('finds feature keys that have no database row', async () => {
    expect(await findMissingFeatureKeys(db, ['payments', 'not.in.database'])).toEqual([
      'not.in.database',
    ]);
  });

  it('stays quiet when every key in the code exists in the database', async () => {
    const warnings: unknown[] = [];
    await warnAboutMissingFeatures(db, { warn: (...args: unknown[]) => warnings.push(args) });
    expect(warnings).toHaveLength(0);
  });
});

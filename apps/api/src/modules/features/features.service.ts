import { ALL_FEATURE_KEYS, ErrorCodes, isFeatureKey, type FeatureKey } from '@appt/shared';
import type { FastifyBaseLogger } from 'fastify';
import type { Knex } from '../../db/knex.js';
import { AppError } from '../../utils/errors.js';
import { findBusinessById } from '../businesses/businesses.repository.js';
import { decideFeatures, enabledKeys, type FeatureDecision } from './feature-rules.js';
import {
  deleteBusinessSetting,
  findBusinessSetting,
  findFeature,
  findMissingFeatureKeys,
  insertFeatureAudit,
  loadFeatureStates,
  upsertBusinessSetting,
} from './features.repository.js';

/** Who switched a feature: a logged-in user, and how (dashboard, cli, ...). */
export type FeatureChangedBy = { userId?: string | null; via: string };

export type FeatureServiceOptions = { log: Pick<FastifyBaseLogger, 'error' | 'warn'> };

export type FeatureService = ReturnType<typeof createFeatureService>;

/**
 * The one place that answers "does this business have this feature?".
 * Used by route guards, services and background tasks alike.
 *
 * - Read from the database on every check (one small query), so a change
 *   applies on the very next request, from any server or the CLI.
 * - If the flags can't be loaded, every feature counts as off (fail closed).
 */
export function createFeatureService(db: Knex, options: FeatureServiceOptions) {
  async function getEnabledFeatures(businessId: string): Promise<Set<FeatureKey>> {
    try {
      return enabledKeys(await getFeatureDecisions(businessId));
    } catch (err) {
      options.log.error({ err, businessId }, 'could not load feature flags; treating all as off');
      return new Set();
    }
  }

  /** Every feature with its value and where the value came from. */
  async function getFeatureDecisions(businessId: string): Promise<FeatureDecision[]> {
    return decideFeatures(await loadFeatureStates(db, businessId));
  }

  async function isFeatureEnabled(businessId: string, key: FeatureKey): Promise<boolean> {
    return (await getEnabledFeatures(businessId)).has(key);
  }

  /** Throws 403 FEATURE_DISABLED unless the business has the feature. */
  async function assertFeatureEnabled(businessId: string, key: FeatureKey): Promise<void> {
    if (!(await isFeatureEnabled(businessId, key))) {
      throw new AppError(
        403,
        ErrorCodes.FEATURE_DISABLED,
        'This feature is not available for this business',
      );
    }
  }

  /** Switches a feature on or off for one business. */
  async function setFeature(input: {
    businessId: string;
    featureKey: string;
    enabled: boolean;
    changedBy: FeatureChangedBy;
  }): Promise<void> {
    await db.transaction(async (trx) => {
      await assertBusinessExists(trx, input.businessId);
      const key = await assertKnownFeature(trx, input.featureKey);
      const previous = await findBusinessSetting(trx, input.businessId, key);
      if (previous === input.enabled) return;

      await upsertBusinessSetting(trx, {
        businessId: input.businessId,
        featureKey: key,
        enabled: input.enabled,
        updatedBy: input.changedBy.userId ?? null,
      });
      await insertFeatureAudit(trx, {
        businessId: input.businessId,
        featureKey: key,
        oldValue: previous,
        newValue: input.enabled,
        changedBy: input.changedBy.userId ?? null,
        changedVia: input.changedBy.via,
      });
    });
  }

  /** Removes a business's own setting, so the feature's default applies again. */
  async function resetFeature(input: {
    businessId: string;
    featureKey: string;
    changedBy: FeatureChangedBy;
  }): Promise<void> {
    await db.transaction(async (trx) => {
      await assertBusinessExists(trx, input.businessId);
      const key = await assertKnownFeature(trx, input.featureKey);
      const previous = await findBusinessSetting(trx, input.businessId, key);
      if (previous === null) return;

      await deleteBusinessSetting(trx, input.businessId, key);
      await insertFeatureAudit(trx, {
        businessId: input.businessId,
        featureKey: key,
        oldValue: previous,
        newValue: null,
        changedBy: input.changedBy.userId ?? null,
        changedVia: input.changedBy.via,
      });
    });
  }

  return {
    getEnabledFeatures,
    getFeatureDecisions,
    isFeatureEnabled,
    assertFeatureEnabled,
    setFeature,
    resetFeature,
  };
}

/**
 * Startup check: warns about feature keys in the code that have no database row.
 * They count as off, so nothing breaks; this just catches a forgotten migration.
 */
export async function warnAboutMissingFeatures(
  db: Knex,
  log: Pick<FastifyBaseLogger, 'warn'>,
): Promise<void> {
  const missing = await findMissingFeatureKeys(db, ALL_FEATURE_KEYS);
  if (missing.length > 0) {
    log.warn({ missing }, 'feature keys without a database row (treated as off); add a migration');
  }
}

async function assertBusinessExists(db: Knex, businessId: string): Promise<void> {
  if (!(await findBusinessById(db, businessId))) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, 'Business not found');
  }
}

async function assertKnownFeature(db: Knex, featureKey: string): Promise<FeatureKey> {
  if (!isFeatureKey(featureKey) || !(await findFeature(db, featureKey))) {
    throw new AppError(404, ErrorCodes.NOT_FOUND, `Unknown feature: ${featureKey}`);
  }
  return featureKey;
}

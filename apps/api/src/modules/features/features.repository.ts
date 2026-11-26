import type { Knex } from '../../db/knex.js';
import type { FeatureAuditLogRow, FeatureRow } from '../../db/tables.js';
import type { FeatureState } from './feature-rules.js';

/** Every feature with the business's own setting (if any), in one query. */
export async function loadFeatureStates(db: Knex, businessId: string): Promise<FeatureState[]> {
  return db('features as f')
    .leftJoin('business_features as bf', (join) =>
      join.on('bf.featureKey', '=', 'f.key').andOn('bf.businessId', '=', db.raw('?', [businessId])),
    )
    .select('f.key', 'f.defaultEnabled', 'bf.enabled as businessEnabled') as unknown as Promise<
    FeatureState[]
  >;
}

export async function findFeature(db: Knex, key: string): Promise<FeatureRow | undefined> {
  return db('features').where({ key }).first();
}

export async function findBusinessSetting(
  db: Knex,
  businessId: string,
  featureKey: string,
): Promise<boolean | null> {
  const row = await db('business_features').where({ businessId, featureKey }).first('enabled');
  return row ? row.enabled : null;
}

export async function upsertBusinessSetting(
  db: Knex,
  setting: { businessId: string; featureKey: string; enabled: boolean; updatedBy: string | null },
): Promise<void> {
  await db('business_features')
    .insert(setting)
    .onConflict(['businessId', 'featureKey'])
    .merge(['enabled', 'updatedBy', 'updatedAt']);
}

export async function deleteBusinessSetting(
  db: Knex,
  businessId: string,
  featureKey: string,
): Promise<void> {
  await db('business_features').where({ businessId, featureKey }).delete();
}

export async function insertFeatureAudit(
  db: Knex,
  entry: Omit<FeatureAuditLogRow, 'id' | 'createdAt'>,
): Promise<void> {
  await db('feature_audit_log').insert(entry);
}

/** Registry keys that have no row in the database (a forgotten migration). */
export async function findMissingFeatureKeys(db: Knex, keys: readonly string[]): Promise<string[]> {
  const existing = new Set(await db('features').whereIn('key', keys).pluck('key'));
  return keys.filter((key) => !existing.has(key));
}

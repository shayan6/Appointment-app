import { ALL_FEATURE_KEYS, type FeatureKey } from '@appt/shared';

/** What the database says about one feature for one business. */
export type FeatureState = {
  key: string;
  defaultEnabled: boolean;
  /** The business's own setting, or null if it has none. */
  businessEnabled: boolean | null;
};

/** Where a feature's value came from; shown by the CLI and later the admin screen. */
export type FeatureSource = 'business' | 'default' | 'missing';

export type FeatureDecision = { key: FeatureKey; enabled: boolean; source: FeatureSource };

/**
 * Decides every feature in the code registry for one business:
 *   1. not in the database                → off
 *   2. the business has its own setting   → that setting
 *   3. otherwise                          → the feature's default (on)
 * Database rows for keys that aren't in the code registry are ignored.
 */
export function decideFeatures(states: readonly FeatureState[]): FeatureDecision[] {
  const byKey = new Map(states.map((state) => [state.key, state]));

  return ALL_FEATURE_KEYS.map((key) => {
    const state = byKey.get(key);
    if (!state) return { key, enabled: false, source: 'missing' };
    if (state.businessEnabled !== null) {
      return { key, enabled: state.businessEnabled, source: 'business' };
    }
    return { key, enabled: state.defaultEnabled, source: 'default' };
  });
}

export function enabledKeys(decisions: readonly FeatureDecision[]): Set<FeatureKey> {
  return new Set(decisions.filter((d) => d.enabled).map((d) => d.key));
}

import { describe, expect, it } from 'vitest';
import { ALL_FEATURE_KEYS } from '@appt/shared';
import {
  decideFeatures,
  enabledKeys,
  type FeatureState,
} from '../../../../src/modules/features/feature-rules.js';

function state(key: string, overrides: Partial<FeatureState> = {}): FeatureState {
  return { key, defaultEnabled: true, businessEnabled: null, ...overrides };
}

function decision(states: FeatureState[], key: string) {
  return decideFeatures(states).find((d) => d.key === key);
}

describe('decideFeatures', () => {
  it('uses the default when the business has no setting of its own', () => {
    expect(decision([state('payments')], 'payments')).toEqual({
      key: 'payments',
      enabled: true,
      source: 'default',
    });
  });

  it("uses the business's own setting, in both directions", () => {
    expect(decision([state('payments', { businessEnabled: false })], 'payments')).toEqual({
      key: 'payments',
      enabled: false,
      source: 'business',
    });
    expect(
      decision([state('payments', { defaultEnabled: false, businessEnabled: true })], 'payments'),
    ).toEqual({ key: 'payments', enabled: true, source: 'business' });
  });

  it('treats a feature missing from the database as off', () => {
    expect(decision([], 'payments')).toEqual({
      key: 'payments',
      enabled: false,
      source: 'missing',
    });
  });

  it('decides every registry key, and ignores database keys the code does not know', () => {
    const decisions = decideFeatures([state('unknown.feature')]);
    expect(decisions.map((d) => d.key)).toEqual([...ALL_FEATURE_KEYS]);
    expect(enabledKeys(decisions).size).toBe(0);
  });
});

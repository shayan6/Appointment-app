import type { ReactNode } from 'react';
import { FeaturesContext } from './features-context';

export interface FeaturesProviderProps {
  /** Enabled feature keys from the API (`/auth/me` or `/public/b/:slug`). */
  features: readonly string[];
  children: ReactNode;
}

/**
 * Makes the business's enabled features available to `useFeature` and `<FeatureGate>`.
 * Put it near the root, once the features have loaded.
 */
export function FeaturesProvider({ features, children }: FeaturesProviderProps) {
  const enabled = new Set(features);

  return <FeaturesContext value={enabled}>{children}</FeaturesContext>;
}

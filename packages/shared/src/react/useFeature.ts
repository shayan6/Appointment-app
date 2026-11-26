import { use } from 'react';
import type { FeatureKey } from '../features';
import { FeaturesContext } from './features-context';

/**
 * Whether the current business has a feature. Off when unknown or not loaded yet.
 * For showing and hiding UI only; the API enforces features itself.
 */
export function useFeature(key: FeatureKey): boolean {
  return use(FeaturesContext).has(key);
}

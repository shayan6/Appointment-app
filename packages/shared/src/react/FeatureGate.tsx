import type { ReactNode } from 'react';
import type { FeatureKey } from '../features';
import { useFeature } from './useFeature';

export interface FeatureGateProps {
  feature: FeatureKey;
  children: ReactNode;
  /** Shown when the feature is off. Nothing by default. */
  fallback?: ReactNode;
}

/** Renders its children only when the business has the feature. */
export function FeatureGate({ feature, children, fallback = null }: FeatureGateProps) {
  const isEnabled = useFeature(feature);

  return isEnabled ? children : fallback;
}

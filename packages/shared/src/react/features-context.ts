import { createContext } from 'react';

/** The enabled feature keys for the current business. Empty (all off) until loaded. */
export const FeaturesContext = createContext<ReadonlySet<string>>(new Set());

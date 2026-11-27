import { DEFAULT_LANGUAGE, isLanguage, type Language } from './languages';

const STORAGE_KEY = 'appt.language';

export interface LanguageHints {
  /** `?lang=ur` in the link, e.g. from a WhatsApp message in Urdu */
  queryLanguage: string | null;
  /** The customer's earlier choice on this device */
  storedLanguage: string | null;
  /** The browser's preferred languages, e.g. ['ur-PK', 'en'] */
  browserLanguages: readonly string[];
}

/** First match wins: the link, the customer's earlier choice, the browser, then English. */
export function detectLanguage(hints: LanguageHints): Language {
  if (isLanguage(hints.queryLanguage)) return hints.queryLanguage;
  if (isLanguage(hints.storedLanguage)) return hints.storedLanguage;
  for (const tag of hints.browserLanguages) {
    const base = tag.toLowerCase().split('-')[0];
    if (isLanguage(base)) return base;
  }
  return DEFAULT_LANGUAGE;
}

export function readLanguageHints(): LanguageHints {
  return {
    queryLanguage: new URLSearchParams(window.location.search).get('lang'),
    storedLanguage: readStoredLanguage(),
    browserLanguages: navigator.languages ?? [navigator.language],
  };
}

/** Remembers the choice on this device. Storage can be unavailable (private mode); that's fine. */
export function storeLanguage(language: Language): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Not remembered; the customer can choose again next time.
  }
}

function readStoredLanguage(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

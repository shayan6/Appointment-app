/** Languages the booking app supports. Urdu is written right to left. */
export const LANGUAGES = {
  en: { label: 'English', direction: 'ltr', locale: 'en-PK' },
  ur: { label: 'اردو', direction: 'rtl', locale: 'ur-PK' },
} as const;

export type Language = keyof typeof LANGUAGES;

export const DEFAULT_LANGUAGE: Language = 'en';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && value in LANGUAGES;
}

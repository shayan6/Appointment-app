import { createContext } from 'react';
import { DEFAULT_LANGUAGE, LANGUAGES, type Language } from './languages';
import { translate, type MessageKey, type MessageParams } from './messages';

export interface I18nValue {
  language: Language;
  direction: 'ltr' | 'rtl';
  /** For Intl formatting: 'en-PK' or 'ur-PK' */
  locale: string;
  t: (key: MessageKey, params?: MessageParams) => string;
  setLanguage: (language: Language) => void;
}

export const I18nContext = createContext<I18nValue>({
  language: DEFAULT_LANGUAGE,
  direction: LANGUAGES[DEFAULT_LANGUAGE].direction,
  locale: LANGUAGES[DEFAULT_LANGUAGE].locale,
  t: (key, params) => translate(DEFAULT_LANGUAGE, key, params),
  setLanguage: () => {},
});

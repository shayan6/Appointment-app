import { useEffect, useState, type ReactNode } from 'react';
import { I18nContext, type I18nValue } from './i18n-context';
import { LANGUAGES, type Language } from './languages';
import { translate } from './messages';
import { storeLanguage } from './detect-language';

export interface I18nProviderProps {
  initialLanguage: Language;
  children: ReactNode;
}

/** Holds the current language and keeps <html lang dir> in step, so Urdu reads right to left. */
export function I18nProvider({ initialLanguage, children }: I18nProviderProps) {
  function changeLanguage(next: Language) {
    setLanguage(next);
    storeLanguage(next);
  }

  const [language, setLanguage] = useState(initialLanguage);
  const { direction, locale } = LANGUAGES[language];
  const value: I18nValue = {
    language,
    direction,
    locale,
    t: (key, params) => translate(language, key, params),
    setLanguage: changeLanguage,
  };

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = direction;
  }, [language, direction]);

  return <I18nContext value={value}>{children}</I18nContext>;
}

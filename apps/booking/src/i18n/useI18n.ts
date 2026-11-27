import { use } from 'react';
import { I18nContext, type I18nValue } from './i18n-context';

/** The current language, its direction and locale, and `t()` for translated text. */
export function useI18n(): I18nValue {
  return use(I18nContext);
}

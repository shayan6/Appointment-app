import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { I18nProvider } from '../src/i18n/I18nProvider';
import type { Language } from '../src/i18n/languages';

// Intl puts non-breaking spaces in prices and times; isolate() adds invisible direction marks.
const SPECIAL_SPACES = new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'g');
const DIRECTION_MARKS = new RegExp(`[${String.fromCharCode(0x2068, 0x2069)}]`, 'g');

/**
 * Renders a component in English or Urdu to HTML, with special spaces made plain
 * and direction marks removed, so tests can look for text as people read it.
 */
export function renderInLanguage(language: Language, node: ReactNode): string {
  return renderToStaticMarkup(<I18nProvider initialLanguage={language}>{node}</I18nProvider>)
    .replace(SPECIAL_SPACES, ' ')
    .replace(DIRECTION_MARKS, '');
}

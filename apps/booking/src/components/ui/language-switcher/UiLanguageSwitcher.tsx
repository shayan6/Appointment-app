import { useI18n } from '../../../i18n/useI18n';
import { LANGUAGES, type Language } from '../../../i18n/languages';

const languageOrder = Object.keys(LANGUAGES) as Language[];

/** English / اردو toggle. Each option is labelled in its own language. */
export function UiLanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();

  return (
    <div
      role="group"
      aria-label={t('language.label')}
      className="flex shrink-0 rounded-full border border-neutral-300 p-0.5 text-sm"
    >
      {languageOrder.map((option) => (
        <button
          key={option}
          type="button"
          lang={option}
          aria-pressed={option === language}
          onClick={() => setLanguage(option)}
          className={
            option === language
              ? 'rounded-full bg-neutral-900 px-3 py-1 text-white'
              : 'rounded-full px-3 py-1 text-neutral-600 hover:text-neutral-900'
          }
        >
          {LANGUAGES[option].label}
        </button>
      ))}
    </div>
  );
}

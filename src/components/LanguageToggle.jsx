import { useTranslation } from 'react-i18next';

export default function LanguageToggle() {
  const { i18n, t } = useTranslation();
  const lang = i18n.language;
  return (
    <div role="group" aria-label={t('common.language')} className="flex rounded-full border border-line bg-white p-0.5 text-sm font-bold">
      {[['en', 'EN'], ['kn', 'ಕನ್ನಡ']].map(([code, label]) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={lang === code}
          onClick={() => i18n.changeLanguage(code)}
          className={`min-h-10 min-w-12 cursor-pointer rounded-full px-3 transition-colors ${lang === code ? 'bg-navy text-white' : 'text-navy hover:bg-card'}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

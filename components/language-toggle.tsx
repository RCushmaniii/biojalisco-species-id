'use client';

import { useLanguage } from '@/hooks/use-language';

export function LanguageToggle() {
  const { lang, setLang } = useLanguage();

  return (
    <div className="lang-toggle" role="group" aria-label="Language / Idioma">
      <button
        className={`lang-btn ${lang === 'es' ? 'active' : ''}`}
        onClick={() => setLang('es')}
        aria-pressed={lang === 'es'}
        aria-label="Español"
        lang="es"
      >
        ES
      </button>
      <button
        className={`lang-btn ${lang === 'en' ? 'active' : ''}`}
        onClick={() => setLang('en')}
        aria-pressed={lang === 'en'}
        aria-label="English"
        lang="en"
      >
        EN
      </button>
    </div>
  );
}

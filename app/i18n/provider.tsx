'use client';

import {createContext, useContext, useEffect, useMemo, useState} from 'react';
import {messages, type Locale, type Messages} from './catalog';

type I18nValue = {locale: Locale; setLocale: (locale: Locale) => void; t: Messages};
const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({locale, children}: {locale: Locale; children: React.ReactNode}) {
  const [current, setCurrent] = useState(locale);
  useEffect(() => {
    document.documentElement.lang = current;
  }, [current]);
  const value = useMemo<I18nValue>(() => ({
    locale: current,
    t: messages[current],
    setLocale(next) {
      setCurrent(next);
      document.documentElement.lang = next;
      try { localStorage.setItem('oye.locale', next); } catch { /* Storage is optional. */ }
      document.cookie = `oye-locale=${next};path=/;max-age=31536000;SameSite=Lax`;
      const url = new URL(window.location.href);
      url.searchParams.set('lang', next);
      window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    },
  }), [current]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used within I18nProvider');
  return value;
}

export function LanguageSwitcher({className = ''}: {className?: string}) {
  const {locale, setLocale, t} = useI18n();
  return <div className={`lang-switch ${className}`.trim()} role="group" aria-label={t.language.label}>
    <button type="button" aria-pressed={locale === 'fr'} aria-label={t.language.french} onClick={() => setLocale('fr')}>FR</button>
    <button type="button" aria-pressed={locale === 'en'} aria-label={t.language.english} onClick={() => setLocale('en')}>EN</button>
  </div>;
}

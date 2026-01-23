/**
 * Language Context
 * Provides language state management across the app
 * Syncs with i18n and localStorage
 */

import { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { type SupportedLanguage, changeLanguage as i18nChangeLanguage, getCurrentLanguage } from '@/i18n';

interface LanguageContextType {
  /** Current selected language */
  language: SupportedLanguage;
  /** Change the language (updates i18n and localStorage) */
  setLanguage: (lang: SupportedLanguage) => void;
}

const LanguageContext = createContext<LanguageContextType | null>(null);

interface LanguageProviderProps {
  children: ReactNode;
}

export function LanguageProvider({ children }: LanguageProviderProps) {
  const [language, setLanguageState] = useState<SupportedLanguage>(getCurrentLanguage);

  // Sync with i18n on mount
  useEffect(() => {
    const saved = localStorage.getItem('gameLanguage') as SupportedLanguage | null;
    if (saved && (saved === 'en' || saved === 'ru')) {
      setLanguageState(saved);
      i18nChangeLanguage(saved);
    }
  }, []);

  const setLanguage = (lang: SupportedLanguage) => {
    setLanguageState(lang);
    i18nChangeLanguage(lang);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

/**
 * Hook to access and change the current language
 */
export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}

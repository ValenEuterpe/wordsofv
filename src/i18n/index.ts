/**
 * i18n Configuration
 * Sets up react-i18next for multi-language support
 */

import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import ru from './locales/ru.json';

// Get saved language from localStorage or default to 'en'
const savedLanguage = localStorage.getItem('gameLanguage') || 'en';

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      ru: { translation: ru },
    },
    lng: savedLanguage,
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false, // React already escapes values
    },
  });

export default i18n;

/** Supported languages */
export type SupportedLanguage = 'en' | 'ru';

/** List of supported languages with metadata */
export const SUPPORTED_LANGUAGES: { code: SupportedLanguage; flag: string; nativeName: string }[] = [
  { code: 'en', flag: '🇬🇧', nativeName: 'English' },
  { code: 'ru', flag: '🇷🇺', nativeName: 'Русский' },
];

/**
 * Change the current language
 * Also saves to localStorage for persistence
 */
export function changeLanguage(lang: SupportedLanguage): void {
  i18n.changeLanguage(lang);
  localStorage.setItem('gameLanguage', lang);
}

/**
 * Get the current language
 */
export function getCurrentLanguage(): SupportedLanguage {
  return (i18n.language as SupportedLanguage) || 'en';
}

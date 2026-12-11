import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

import en from './en.json';
import hi from './hi.json';

const LANGUAGE_KEY = 'app_language';

const resources = {
  en: { translation: en },
  hi: { translation: hi },
} as const;

export type SupportedLanguage = keyof typeof resources;
export type TranslationKey = string;

export const LANGUAGES: Record<
  SupportedLanguage,
  { label: string; nativeLabel: string }
> = {
  en: { label: 'English', nativeLabel: 'English' },
  hi: { label: 'Hindi', nativeLabel: 'हिंदी' },
};

export const getStoredLanguage = async (): Promise<SupportedLanguage> => {
  if (Platform.OS === 'web' && typeof window === 'undefined') {
    return 'en';
  }
  try {
    const stored = await AsyncStorage.getItem(LANGUAGE_KEY);
    if (stored && (stored === 'en' || stored === 'hi')) {
      return stored as SupportedLanguage;
    }
  } catch {
    // Ignore storage errors
  }
  return 'en';
};

export const setStoredLanguage = async (
  language: SupportedLanguage,
): Promise<void> => {
  if (Platform.OS === 'web' && typeof window === 'undefined') {
    return;
  }
  try {
    await AsyncStorage.setItem(LANGUAGE_KEY, language);
  } catch {
    // Ignore storage errors
  }
};

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;

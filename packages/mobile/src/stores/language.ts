import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import i18n from '../locales/i18n';
import {
  SupportedLanguage,
  LANGUAGES,
  getStoredLanguage,
  setStoredLanguage,
} from '../locales/i18n';

interface LanguageState {
  language: SupportedLanguage;
  isLoading: boolean;

  initialize: () => Promise<void>;
  setLanguage: (language: SupportedLanguage) => Promise<void>;
}

export const useLanguageStore = create<LanguageState>((set, get) => ({
  language: 'en',
  isLoading: true,

  initialize: async () => {
    try {
      const stored = await getStoredLanguage();
      set({ language: stored });
      i18n.changeLanguage(stored);
    } catch {
      set({ language: 'en' });
      i18n.changeLanguage('en');
    } finally {
      set({ isLoading: false });
    }
  },

  setLanguage: async (language: SupportedLanguage) => {
    set({ language });
    await setStoredLanguage(language);
    await i18n.changeLanguage(language);
  },
}));

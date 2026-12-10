import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type WebLanguage = 'en' | 'hi';

interface LanguageState {
  language: WebLanguage;
  setLanguage: (lang: WebLanguage) => void;
}

export const useLanguageStore = create<LanguageState>()(
  persist(
    (set) => ({
      language: 'en',
      setLanguage: (language) => set({ language }),
    }),
    {
      name: 'mistripe-language',
    },
  ),
);

export const WEB_COPY = {
  en: {
    discover: 'Discover',
    topPros: 'Top pros',
    howItWorks: 'How it works',
    becomeAPro: 'Become a pro',
    support: 'Support',
    myRequests: 'My Requests',
    favorites: 'Favorites',
    profile: 'Profile',
    signIn: 'Sign in',
    getStarted: 'Get started',
    dashboard: 'Dashboard',
    messages: 'Messages',
    logOut: 'Log out',
  },
  hi: {
    discover: 'खोजें',
    topPros: 'शीर्ष प्रो',
    howItWorks: 'यह कैसे काम करता है',
    becomeAPro: 'प्रो बनें',
    support: 'सहायता',
    myRequests: 'मेरे अनुरोध',
    favorites: 'पसंदीदा',
    profile: 'प्रोफ़ाइल',
    signIn: 'साइन इन',
    getStarted: 'शुरू करें',
    dashboard: 'डैशबोर्ड',
    messages: 'संदेश',
    logOut: 'लॉग आउट',
  },
} as const;

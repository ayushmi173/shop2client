import { useTranslation as useI18nTranslation } from 'react-i18next';
import { useLanguageStore } from '../stores/language';

export function useTranslation() {
  const { t } = useI18nTranslation();
  const { language, setLanguage } = useLanguageStore();

  return {
    t,
    language,
    setLanguage,
  };
}

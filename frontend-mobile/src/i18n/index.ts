import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Localization from 'expo-localization';
import { I18nManager } from 'react-native';

import fr from './locales/fr.json';
import ar from './locales/ar.json';
import en from './locales/en.json';

export const SUPPORTED_LANGUAGES = ['fr', 'ar', 'en'] as const;
export type SupportedLanguage = typeof SUPPORTED_LANGUAGES[number];
export const LANGUAGE_STORAGE_KEY = 'user-language';

const resources = {
  fr: { translation: fr },
  ar: { translation: ar },
  en: { translation: en },
};

function resolveInitialLanguage(stored: string | null): SupportedLanguage {
  if (stored && (SUPPORTED_LANGUAGES as readonly string[]).includes(stored)) {
    return stored as SupportedLanguage;
  }
  const device = Localization.getLocales()?.[0]?.languageCode ?? 'fr';
  if ((SUPPORTED_LANGUAGES as readonly string[]).includes(device)) {
    return device as SupportedLanguage;
  }
  return 'fr';
}

export function isRtlLanguage(lang: string): boolean {
  return lang === 'ar';
}

export async function initI18n(): Promise<SupportedLanguage> {
  const stored = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY);
  const initial = resolveInitialLanguage(stored);

  await i18n
    .use(initReactI18next)
    .init({
      resources,
      lng: initial,
      fallbackLng: 'fr',
      compatibilityJSON: 'v4',
      interpolation: { escapeValue: false },
      returnNull: false,
    });

  const shouldBeRtl = isRtlLanguage(initial);
  if (I18nManager.isRTL !== shouldBeRtl) {
    try {
      I18nManager.allowRTL(shouldBeRtl);
      I18nManager.forceRTL(shouldBeRtl);
    } catch {}
  }

  return initial;
}

export async function setAppLanguage(lang: SupportedLanguage): Promise<boolean> {
  await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  await i18n.changeLanguage(lang);
  const shouldBeRtl = isRtlLanguage(lang);
  if (I18nManager.isRTL !== shouldBeRtl) {
    I18nManager.allowRTL(shouldBeRtl);
    I18nManager.forceRTL(shouldBeRtl);
    return true;
  }
  return false;
}

export default i18n;

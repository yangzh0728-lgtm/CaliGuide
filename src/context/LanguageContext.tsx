import { getInitialLanguage } from "../lib/initialLanguage";
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import {
  LANGUAGES,
  LANGUAGE_STORAGE_KEY,
  LanguageCode,
  TranslationKey,
  isLanguageCode,
  translate,
} from "../i18n/translations";
import { usePrivacyConsent } from "./PrivacyConsentContext";
import { readPreferenceStorage, writePreferenceStorage } from "../lib/privacyConsent";

interface LanguageContextValue {
  language: LanguageCode;
  languages: typeof LANGUAGES;
  setLanguage: (language: LanguageCode) => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const { isPreferencesAllowed } = usePrivacyConsent();
  const [language, setLanguage] = useState<LanguageCode>(() => {
    if (typeof window === "undefined") {
      return "en";
    }

    let storedLanguage: string | null = null;
    try { storedLanguage = readPreferenceStorage(window.localStorage, LANGUAGE_STORAGE_KEY, isPreferencesAllowed); } catch { /* Language still works when browser storage is unavailable. */ }
    return getInitialLanguage(storedLanguage, navigator.languages ?? [navigator.language], new URLSearchParams(window.location.search).get("lang"));
  });

  useEffect(() => {
    document.documentElement.lang = language;
    try { writePreferenceStorage(
      window.localStorage,
      LANGUAGE_STORAGE_KEY,
      language,
      isPreferencesAllowed,
    ); } catch { /* Keep the current choice in memory if storage is blocked. */ }
  }, [isPreferencesAllowed, language]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      languages: LANGUAGES,
      setLanguage,
      t: (key) => translate(language, key),
    }),
    [language],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return context;
}

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { getTranslations, translateCropName, type AppLanguage } from '../lib/i18n';
import { apiRequest, getStoredToken } from '../lib/api';

const LANG_KEY = 'fmc_language';

function readStoredLang(): AppLanguage {
  try {
    const val = localStorage.getItem(LANG_KEY);
    if (val === 'hi' || val === 'te' || val === 'en') return val;
  } catch {
    // ignore storage errors
  }
  return 'en';
}

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage, syncServer?: boolean) => void;
  t: ReturnType<typeof getTranslations>;
  cropLabel: (cropName: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(readStoredLang);

  const setLang = useCallback((next: AppLanguage, syncServer = true) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore
    }
    if (syncServer && getStoredToken()) {
      apiRequest('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ preferredLanguage: next }),
      }).catch(() => {
        // silent sync fallback
      });
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const cropLabel = useCallback(
    (cropName: string) => translateCropName(cropName, lang),
    [lang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        t: getTranslations(lang),
        cropLabel,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}

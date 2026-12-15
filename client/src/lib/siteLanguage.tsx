/**
 * The site's display language: English or French.
 *
 * One site, two languages. Every page reads its wording through `useT()`,
 * which picks the English or French text of each pair. The visitor's choice
 * is remembered in this browser. Without a choice, a visit that starts on the
 * Quebec section, or a browser set to French, starts in French.
 *
 * Course content is separate: a course's questions are in the language they
 * were written in, and the study screens follow the course (see
 * studyLocale.tsx), so an Ontario course never turns French and a Quebec
 * course never turns English.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation } from "wouter";

export type SiteLanguage = "en" | "fr";

const STORAGE_KEY = "echelon-site-language";

function storedLanguage(): SiteLanguage | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === "en" || value === "fr" ? value : null;
  } catch {
    return null;
  }
}

/** The starting language when the visitor has not chosen one. */
export function defaultSiteLanguage(pathname: string, browserLanguages: readonly string[]): SiteLanguage {
  if (pathname === "/quebec" || pathname.startsWith("/quebec/")) return "fr";
  return browserLanguages[0]?.toLowerCase().startsWith("fr") ? "fr" : "en";
}

function initialLanguage(): SiteLanguage {
  if (typeof window === "undefined") return "en";
  return storedLanguage() ?? defaultSiteLanguage(window.location.pathname, navigator.languages ?? [navigator.language]);
}

type SiteLanguageValue = { language: SiteLanguage; setLanguage: (language: SiteLanguage) => void };

// Outside the provider (isolated component tests) the site is English, exactly as before.
const SiteLanguageContext = createContext<SiteLanguageValue>({ language: "en", setLanguage: () => {} });

export function SiteLanguageProvider({ children, initial }: { children: ReactNode; initial?: SiteLanguage }) {
  const [language, setLanguageState] = useState<SiteLanguage>(() => initial ?? initialLanguage());
  const setLanguage = useCallback((next: SiteLanguage) => {
    setLanguageState(next);
    try { window.localStorage.setItem(STORAGE_KEY, next); } catch { /* choice lasts for this visit only */ }
  }, []);
  const [location] = useLocation();
  useEffect(() => {
    // Entering the Quebec section without an explicit choice switches to French.
    if (!storedLanguage() && defaultSiteLanguage(location, []) === "fr") setLanguageState("fr");
  }, [location]);
  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage]);
  return <SiteLanguageContext.Provider value={value}>{children}</SiteLanguageContext.Provider>;
}

export function useSiteLanguage(): SiteLanguageValue {
  return useContext(SiteLanguageContext);
}

/** Returns `t(english, french)`, which picks the text for the current language. */
export function useT(): (english: string, french: string) => string {
  const { language } = useSiteLanguage();
  return useCallback((english: string, french: string) => language === "fr" ? french : english, [language]);
}

/** The small EN | FR switch shown in the header and mobile menu. */
export function LanguageSwitch({ className }: { className?: string }) {
  const { language, setLanguage } = useSiteLanguage();
  return (
    <div className={`echelon-language-switch${className ? ` ${className}` : ""}`} role="group" aria-label={language === "fr" ? "Langue du site" : "Site language"}>
      {(["en", "fr"] as const).map(option => (
        <button key={option} type="button" lang={option} aria-pressed={language === option}
          className={language === option ? "is-active" : undefined}
          onClick={() => setLanguage(option)}>
          <span aria-hidden="true">{option.toUpperCase()}</span>
          <span className="sr-only">{option === "en" ? "English" : "Français"}</span>
        </button>
      ))}
    </div>
  );
}

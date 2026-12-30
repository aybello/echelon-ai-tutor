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
import { HTML_LANG } from "@shared/studyLocale";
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

// The language being rendered right now. The provider sets it before its
// children render, so tr() can be called anywhere during render, including
// in plain helper functions, without threading a hook through every page.
let activeLanguage: SiteLanguage = "en";

/**
 * Pick the English or French text for the current site language. Call it while
 * rendering, never at module load: a constant built at import time would be
 * frozen in whichever language was active then.
 */
export function tr(english: string, french: string): string {
  return activeLanguage === "fr" ? french : english;
}

/** The language being shown right now, for requests that should match it. */
export function currentSiteLanguage(): SiteLanguage {
  return activeLanguage;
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
  // The document says which language it is written in, for screen readers and
  // search engines. Pages set this through usePageMeta, but a few (Teams among
  // them) never call it, so a French page used to announce itself as English.
  // A page that fixes its own language marks the document, and is left alone.
  useEffect(() => {
    if (!document.documentElement.dataset.fixedLang) document.documentElement.lang = HTML_LANG[language];
  }, [language, location]);
  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage]);
  activeLanguage = language;
  // Consumers subscribe with useT/useSiteLanguage. Keep the page tree mounted:
  // changing display language must not discard answers, timers or form drafts.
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

/**
 * The small EN | FR switch shown in the header and mobile menu. The active
 * language is marked aria-current, not aria-pressed, so pages that count their
 * own pressed toggles (filters, province choices) are not affected.
 */
export function LanguageSwitch({ className }: { className?: string }) {
  const { language, setLanguage } = useSiteLanguage();
  return (
    <div className={`echelon-language-switch${className ? ` ${className}` : ""}`} role="group" aria-label={language === "fr" ? "Langue du site" : "Site language"}>
      {(["en", "fr"] as const).map(option => (
        <button key={option} type="button" lang={option} aria-current={language === option ? "true" : undefined}
          className={language === option ? "is-active" : undefined}
          onClick={() => setLanguage(option)}>
          <span aria-hidden="true">{option.toUpperCase()}</span>
          <span className="sr-only">{option === "en" ? "English" : "Français"}</span>
        </button>
      ))}
    </div>
  );
}

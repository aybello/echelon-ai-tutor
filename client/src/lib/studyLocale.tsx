/**
 * React access to the study-screen locale.
 *
 * The locale comes from the course, so it is provided once at the route that
 * knows which course is open. Everything below reads it from context. The
 * default is English, which means a screen that has not been wrapped renders
 * exactly as it did before this existed.
 */
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { studyText, type StudyLocale, type StudyStringKey } from "@shared/studyLocale";

const StudyLocaleContext = createContext<StudyLocale>("en");

export function StudyLocaleProvider({ locale, children }: { locale: StudyLocale; children: ReactNode }) {
  return <StudyLocaleContext.Provider value={locale}>{children}</StudyLocaleContext.Provider>;
}

export function useStudyLocale(): StudyLocale {
  return useContext(StudyLocaleContext);
}

/** Returns a translate function bound to the current locale. */
export function useStudyText(): (key: StudyStringKey, params?: Record<string, string | number>) => string {
  const locale = useStudyLocale();
  return useMemo(() => (key: StudyStringKey, params?: Record<string, string | number>) =>
    studyText(locale, key, params), [locale]);
}

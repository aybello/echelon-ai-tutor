/**
 * Language of the study screens.
 *
 * Quebec's operator exams are written in French, so a Quebec course must present
 * its study screens in French. Every other family stays English. The locale is
 * derived from the course, never from the browser or a query parameter: a
 * learner must not be able to flip an Ontario course into French, and a Quebec
 * course must not silently appear in English because of a browser setting.
 *
 * There is no i18n library here on purpose. Two locales and a few hundred
 * strings do not justify a dependency, and a typed catalogue fails the build
 * when a key is missing rather than silently rendering the key name.
 */
import type { CourseEntry, ExamFamily } from "./courseRegistry";
import type { Phrase } from "./studyStrings/types";
import { QUIZ_STRINGS } from "./studyStrings/quiz";
import { MOCK_EXAM_STRINGS } from "./studyStrings/mockExam";
import { FLASHCARD_STRINGS } from "./studyStrings/flashcards";
import { TUTOR_STRINGS } from "./studyStrings/tutor";
import { ACCESS_STRINGS } from "./studyStrings/access";
import { MODE_BAR_STRINGS } from "./studyStrings/modeBar";
import { SETTINGS_STRINGS } from "./studyStrings/settings";
import { PRACTICE_STRINGS } from "./studyStrings/practice";

export type { StudyLocale } from "./studyStrings/types";
import type { StudyLocale } from "./studyStrings/types";

/** The only family whose exams are set and written in French. */
export function localeForExamFamily(family: ExamFamily): StudyLocale {
  return family === "qc-state" ? "fr" : "en";
}

export function localeForCourse(course?: Pick<CourseEntry, "examFamily"> | null): StudyLocale {
  return course ? localeForExamFamily(course.examFamily) : "en";
}

/** The html lang attribute for a locale, so assistive technology reads it correctly. */
export const HTML_LANG: Record<StudyLocale, string> = { en: "en", fr: "fr-CA" };

/**
 * Every user-visible string on the study screens, composed from one file per
 * screen. The split is deliberate: several screens are converted in parallel,
 * and one catalogue file would make that a merge conflict every time.
 */
export const STUDY_STRINGS = {
  ...QUIZ_STRINGS,
  ...MOCK_EXAM_STRINGS,
  ...FLASHCARD_STRINGS,
  ...TUTOR_STRINGS,
  ...ACCESS_STRINGS,
  ...MODE_BAR_STRINGS,
  ...SETTINGS_STRINGS,
  ...PRACTICE_STRINGS,
} as const satisfies Record<string, Phrase>;

export type StudyStringKey = keyof typeof STUDY_STRINGS;

/**
 * Look up a phrase and fill its {placeholders}.
 *
 * Missing keys cannot happen: the key type is the catalogue's own keys, so a
 * typo fails the build. A placeholder with no value is left as written rather
 * than rendered as "undefined", which is noticeable in review but not alarming
 * to a learner mid-exam.
 */
export function studyText(
  locale: StudyLocale,
  key: StudyStringKey,
  params?: Record<string, string | number>,
): string {
  const phrase = STUDY_STRINGS[key][locale];
  if (!params) return phrase;
  return phrase.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in params ? String(params[name]) : whole);
}

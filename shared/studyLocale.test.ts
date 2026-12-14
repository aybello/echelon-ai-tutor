import { describe, expect, it } from "vitest";
import {
  HTML_LANG, STUDY_STRINGS, localeForCourse, localeForExamFamily, studyText,
  type StudyLocale, type StudyStringKey,
} from "./studyLocale";
import { getAllCourses } from "./courseRegistry";

const LOCALES: StudyLocale[] = ["en", "fr"];

describe("study locale", () => {
  it("puts Quebec courses in French and leaves every other family in English", () => {
    for (const course of getAllCourses()) {
      expect(localeForCourse(course)).toBe(course.examFamily === "qc-state" ? "fr" : "en");
    }
    expect(localeForExamFamily("qc-state")).toBe("fr");
    expect(localeForExamFamily("ontario")).toBe("en");
    expect(localeForExamFamily("us-state")).toBe("en");
  });

  // A missing course must not silently become French.
  it("falls back to English when no course is known", () => {
    expect(localeForCourse(null)).toBe("en");
    expect(localeForCourse(undefined)).toBe("en");
  });

  it("translates every string into both locales, with nothing left blank", () => {
    for (const [key, phrase] of Object.entries(STUDY_STRINGS)) {
      for (const locale of LOCALES) {
        expect(phrase[locale], `${key}.${locale}`).toBeTruthy();
        expect(phrase[locale].trim(), `${key}.${locale} padding`).toBe(phrase[locale]);
      }
    }
  });

  // An untranslated string is worse than an obviously missing one: it looks
  // finished. The literal types already make an exact copy a build error, so
  // this also catches one that differs only by case or punctuation.
  it("has no French string left as a copy of the English", () => {
    const untranslated = Object.entries(STUDY_STRINGS)
      .filter(([, phrase]) => {
        const fr: string = phrase.fr, en: string = phrase.en;
        const bare = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
        // Emoji-only or symbol-only strings are legitimately the same.
        return bare(en).length > 0 && bare(fr) === bare(en);
      })
      .map(([key]) => key);
    expect(untranslated).toEqual([]);
  });

  it("keeps the same placeholders in both locales", () => {
    const placeholders = (text: string) => (text.match(/\{(\w+)\}/g) ?? []).sort();
    for (const [key, phrase] of Object.entries(STUDY_STRINGS)) {
      expect(placeholders(phrase.fr), `${key} placeholders`).toEqual(placeholders(phrase.en));
    }
  });

  it("fills placeholders and leaves an unknown one visible rather than undefined", () => {
    expect(studyText("en", "quiz.questionCounter", { current: 3, total: 50 })).toBe("Question 3 of 50");
    expect(studyText("fr", "quiz.questionCounter", { current: 3, total: 50 })).toBe("Question 3 sur 50");
    expect(studyText("en", "preview.used", { used: 2 })).toContain("{limit}");
    expect(studyText("en", "preview.used", { used: 2 })).not.toContain("undefined");
  });

  it("declares the Quebec page language as Canadian French", () => {
    expect(HTML_LANG.fr).toBe("fr-CA");
    expect(HTML_LANG.en).toBe("en");
  });

  // The English catalogue must match what the screens already render, so that
  // introducing it changes nothing for an English learner.
  it("keeps the exact English wording the screens used before", () => {
    const unchanged: Record<string, string> = {
      "quiz.chooseAnswer": "Choose an answer",
      "quiz.confirmAnswer": "Confirm Answer",
      "quiz.readTopicNotes": "Read topic notes",
      "quiz.askTutor": "Ask the Tutor about this question",
      "bookmark.added": "🔖 Bookmarked",
      "bookmark.removed": "Bookmark removed",
      "bookmark.unavailable": "Bookmark unavailable",
      "bookmark.loading": "Loading bookmark…",
      "bookmark.saveFailed": "Could not save bookmark — please try again.",
      "preview.label": "Free preview",
      "calc.none": "No calculation questions available for this course yet.",
    };
    for (const [key, english] of Object.entries(unchanged)) {
      expect(studyText("en", key as StudyStringKey)).toBe(english);
    }
  });
});

import { resolveCourseKey } from "@shared/courseRegistry";
import { withUSStudyContext } from "@shared/usStudyContext";
import { canadianPracticeHref, courseProvinceHref, funnelProvince } from "@shared/funnelNavigation";
import { hasNovaScotiaProvince } from "@shared/novaScotiaPreparation";
import type { NextStepAction } from "@shared/nextStep";

type CoursePaths = { courseKey: string; quizPath: string; mockExamPath: string };

/** Quick 10 is scored practice, not interactive games; 309A retains its own quiz. */
export function isQuick10Eligible(courseKey: string | null | undefined): boolean {
  const course = courseKey ? resolveCourseKey(courseKey) : undefined;
  return Boolean(course?.isActive && course.courseKey !== "electrician-309a");
}
/** Prefer a supported selection, then a supported enrolled fallback. */
export function chooseQuick10Course(preferred: readonly (string | null | undefined)[], available: readonly string[]): string | null {
  return [...preferred, ...available].find(key => isQuick10Eligible(key)) ?? null;
}
/** Carry only the learner's study context, never tokens or an arbitrary return URL. */
function quick10Context(path: string, courseKey: string, search: string): string {
  const canadian = canadianPracticeHref(path, courseKey, search);
  if (canadian) return canadian;
  const query = new URLSearchParams(search);
  const province = hasNovaScotiaProvince(query) ? "NS" : funnelProvince(query.get("province"));
  return province ? courseProvinceHref(path, courseKey, province, search) : withUSStudyContext(path, courseKey, search);
}

export function quick10DashboardHref(courseKey: string, search: string, firstAttemptsOnly: boolean) {
  const params = new URLSearchParams({ course: courseKey });
  if (firstAttemptsOnly) params.set("view", "progress");
  return quick10Context(`/dashboard?${params}`, courseKey, search);
}

/** The page of the Quick 10 screen, optionally limited to a single question (used to keep a streak). */
export function quick10Href(courseKey: string, search = "", questions?: 1 | "new"): string {
  const params = new URLSearchParams({ course: courseKey });
  if (questions !== undefined) params.set("questions", String(questions));
  return quick10Context(`/quick-10?${params.toString()}`, courseKey, search);
}

/** Where a "What next" button goes. Each suggestion starts its activity directly. */
export function nextStepHref(action: NextStepAction, course: CoursePaths, search = ""): string {
  const practiceHref = (path: string) => canadianPracticeHref(path, course.courseKey, search)
    ?? withUSStudyContext(path, course.courseKey, search);
  switch (action.type) {
    case "question-of-the-day":
      // There is no separate question-of-the-day screen. One answered question keeps the streak going.
      return quick10Href(course.courseKey, search, 1);
    case "missed-questions":
      return practiceHref(`${course.quizPath}?mode=missed`);
    case "topic-practice":
      return practiceHref(`${course.quizPath}?module=${encodeURIComponent(action.module)}`);
    case "mock-exam":
      return practiceHref(course.mockExamPath);
    case "quick-10":
      return quick10Href(course.courseKey, search);
  }
}

/**
 * The old in-page Quick 10 (`?mode=quick10` on a quiz page) is replaced by the /quick-10 screen. Returns where an old
 * link should go, or null when the page should not redirect (any other mode, an unknown course, or 309A, which keeps
 * its own flow).
 */
export function legacyQuick10Redirect(mode: string | null, examType: string | undefined, search = ""): string | null {
  if (mode !== "quick10" || !examType) return null;
  const course = resolveCourseKey(examType);
  if (!course?.isActive || course.courseKey === "electrician-309a") return null;
  return quick10Href(course.courseKey, search);
}

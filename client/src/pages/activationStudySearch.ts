import { resolveCourseKey } from "@shared/courseRegistry";
import { isSharedUSBank } from "@shared/usStudyContext";
import { mockStudyState } from "@shared/usMockFormat";
import { dashboardStudyHref } from "@/lib/courseNavigation";
import { waterStudySearch } from "./accountAccess";

/** Internal diagnostic links use the same validated practice selection as the quiz.
 * Purchase and receipt links remain subject to their own storefront checks. */
export function activationStudySearch(courseKey: string, search: string, authority?: string) {
  const course = resolveCourseKey(courseKey);
  if (!course?.isActive) return "";
  if (isSharedUSBank(course.questionBankKey)) {
    const quiz = dashboardStudyHref(course.quizPath, course, search, authority);
    return new URL(quiz, "https://echelon.invalid").search;
  }
  return waterStudySearch(courseKey, authority, mockStudyState(search));
}

import { getAllActiveCourseKeys, getCourseByKey } from "./courseRegistry";

/** Independent state SQL question banks have no trusted interactive game release. */
export function isInteractiveCourseEligible(courseKey: string): boolean {
  const course = getCourseByKey(courseKey);
  const independentStateBank =
    (course?.examFamily === "us-state" && course.quizPath === `/us/practice/${courseKey}`) ||
    course?.examFamily === "qc-state";
  return !!course?.isActive && courseKey !== "electrician-309a" && !independentStateBank;
}

/** The same canonical cohort must be compiled and validated at runtime. */
export function eligibleInteractiveCourseKeys(): string[] {
  return getAllActiveCourseKeys().filter(isInteractiveCourseEligible).sort();
}

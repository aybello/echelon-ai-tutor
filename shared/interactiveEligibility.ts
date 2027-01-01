import { isElectricianCourse } from "./electricianCourses";
import { getAllActiveCourseKeys, getCourseByKey, wastewaterStreamForProduct } from "./courseRegistry";

/** Independent state SQL question banks have no trusted interactive game release. */
export function isInteractiveCourseEligible(courseKey: string): boolean {
  const course = getCourseByKey(courseKey);
  const independentStateBank =
    // Signed study passes have their own matching games in the learner workspace.
    Boolean(wastewaterStreamForProduct(courseKey)) ||
    (course?.examFamily === "us-state" && course.quizPath === `/us/practice/${courseKey}`) ||
    course?.examFamily === "qc-state" ||
    // Ontario Limited System Surface Water has no reviewed interactive game release yet.
    courseKey === "limited-surface-water";
  return !!course?.isActive && !isElectricianCourse(courseKey) && !independentStateBank;
}

/** The same canonical cohort must be compiled and validated at runtime. */
export function eligibleInteractiveCourseKeys(): string[] {
  return getAllActiveCourseKeys().filter(isInteractiveCourseEligible).sort();
}

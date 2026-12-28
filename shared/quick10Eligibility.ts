import { resolveCourseKey, wastewaterStreamForProduct } from "./courseRegistry";

/** Quick 10 draws from a SQL course bank. The 309A beta and the two US
 * wastewater study passes issue practice inside their own workspaces. */
export function isQuick10Eligible(courseKey: string | null | undefined): boolean {
  const course = courseKey ? resolveCourseKey(courseKey) : undefined;
  return Boolean(course?.isActive && course.courseKey !== "electrician-309a" && !wastewaterStreamForProduct(course.courseKey));
}

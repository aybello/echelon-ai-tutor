import { getCourseForPath } from "@/lib/courseNavigation";
import { isWaterCourse } from "@shared/trades";

/** Use the exact course's system; only water courses link to water guides. */
export function getPracticeGuidePath(path: string): string | null {
  const course = getCourseForPath(path);
  if (!course || !isWaterCourse(course)) return null;
  if (course.courseKey === "oit-ww" || course.track === "wastewater-treatment") return "/wastewater";
  if (course.track === "wastewater-collection") return "/collection-guide";
  if (course.track === "water-distribution") return "/distribution-guide";
  if (course.track === "water-quality") return "/lab?course=" + encodeURIComponent(course.courseKey);
  return "/process";
}

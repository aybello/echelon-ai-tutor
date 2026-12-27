import { practiceGuideContext, supplyGuideContext } from "./guideNavigation";
import { getCourseForPath } from "@/lib/courseNavigation";

/** Use the exact course's system; electrical practice never links to water guides. */
export function getPracticeGuidePath(path: string, search = ""): string | null {
  const course = getCourseForPath(path);
  if (!course || course.track === "construction-electrician") return null;
  if (course.track === "water-quality") return "/lab?course=" + encodeURIComponent(course.courseKey);
  const context = supplyGuideContext(course.courseKey, search)
    ?? (path === course.quizPath ? practiceGuideContext(course, search) : undefined);
  const track = context?.stream ?? course.track;
  const route = course.courseKey === "oit-ww" || track === "wastewater-treatment" ? "/wastewater"
    : track === "wastewater-collection" ? "/collection-guide"
    : track === "water-distribution" ? "/distribution-guide" : "/process";
  if (!context) return route;
  const query = new URLSearchParams(context);
  // Network guides default to the lab. Feedback has a separate action for that.
  if (track === "water-distribution" || track === "wastewater-collection") query.set("resume", "1");
  return route + "?" + query;
}

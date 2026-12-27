import { canadianGuideSelection, practiceGuideContext, combinedQuizContext } from "./guideNavigation";
import { getCourseForPath } from "@/lib/courseNavigation";

/** Use the exact course's system; electrical practice never links to water guides. */
export function getPracticeGuidePath(
  path: string, search = "", hostname = typeof window === "undefined" ? undefined : window.location.hostname,
): string | null {
  const course = getCourseForPath(path);
  if (!course || course.track === "construction-electrician") return null;
  if (course.track === "water-quality") return "/lab?course=" + encodeURIComponent(course.courseKey);
  const context = combinedQuizContext(course, path, search, hostname)
    ?? (path === course.quizPath ? practiceGuideContext(course, search) : undefined);
  const track = context?.stream ?? course.track;
  const route = course.courseKey === "oit-ww" || track === "wastewater-treatment" ? "/wastewater"
    : track === "wastewater-collection" ? "/collection-guide"
    : track === "water-distribution" ? "/distribution-guide" : "/process";
  const canada = !context && path === course.quizPath && canadianGuideSelection(course, search, hostname);
  if (!context && !canada) return route;
  const query = new URLSearchParams(context);
  if (canada) {
    query.set("course", course.courseKey);
    query.set("stream", canada.stream);
    if (canada.province) query.set("province", canada.province);
    else query.set("country", "CA");
  }
  // Network guides default to the lab. Feedback has a separate action for that.
  if (track === "water-distribution" || track === "wastewater-collection") query.set("resume", "1");
  return route + "?" + query;
}

import { supplyGuideContext } from "./guideNavigation";
import { getCourseForPath } from "@/lib/courseNavigation";

/** Use the exact course's system; electrical practice never links to water guides. */
export function getPracticeGuidePath(path: string, search = ""): string | null {
  const course = getCourseForPath(path);
  if (!course || course.track === "construction-electrician") return null;
  const supply = supplyGuideContext(course.courseKey, search);
  if (supply) {
    const context = new URLSearchParams(supply);
    // Distribution opens the 3D lab by default. The reading guide is a separate action.
    return supply.stream === "water-distribution"
      ? `/distribution-guide?${context}&resume=1` : `/process?${context}`;
  }
  if (course.courseKey === "oit-ww" || course.track === "wastewater-treatment") return "/wastewater";
  if (course.track === "wastewater-collection") return "/collection-guide";
  if (course.track === "water-distribution") return "/distribution-guide";
  if (course.track === "water-quality") return "/lab?course=" + encodeURIComponent(course.courseKey);
  return "/process";
}

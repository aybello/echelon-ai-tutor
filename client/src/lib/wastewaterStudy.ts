import { hasNYGuide } from "./nyWastewaterGuide";
import { hasNeweaPractice, neweaHref } from "./newea";
import type { USStateCode } from "@shared/usStateNames";

// Keep free study links separate from the catalogue of registered courses.
// The all-state route test verifies a real guide for each empty stream.
export function wastewaterStudy(state: USStateCode | undefined, stream: string | undefined, hasCourses: boolean, hasOffer = false) {
  if (!state || (stream !== "wastewater-treatment" && stream !== "wastewater-collection")) return;
  if (hasNeweaPractice(state, stream)) {
    return { kind: "regional", href: neweaHref(state), title: "Free NEWEA practice" } as const;
  }
  if (hasCourses) return;
  // When a pass is listed, its purchase section comes before the free guide.
  const href = `/us/courses?state=${state}&stream=${stream}` + (hasOffer ? "#free-study" : "");
  return hasNYGuide(state, stream)
    ? { kind: "ny", href, title: "Free grade guide" } as const
    : { kind: "local", href, title: "Free guide and practice" } as const;
}

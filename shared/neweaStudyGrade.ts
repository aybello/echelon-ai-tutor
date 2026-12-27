import { outlineMockProfile } from "./outlineGradeMock";
import { wastewaterEdition, wastewaterProductKey } from "./wastewaterPaths";

// Voluntary New England collection certification. Never use this as a course
// key or as evidence for a state license or a standardized WPI class.
const states = new Set(["CT", "MA", "ME", "NH", "RI", "VT"]);
export const neweaGrades = ["I", "II", "III", "IV"] as const;
export type NeweaGrade = typeof neweaGrades[number];

export function hasNeweaPractice(state: string | undefined, stream: string | undefined) {
  return stream === "wastewater-collection" && !!state && states.has(state);
}

export function neweaGrade(value: string | null) {
  return neweaGrades.find(grade => grade === value);
}

type Source = "catalogue" | "state-page";

// The state page already has a jurisdiction in its slug.
export function neweaGuideGrade(state: string | undefined, query: URLSearchParams, source: Source = "catalogue") {
  if (!state || !hasNeweaPractice(state, query.get("stream") ?? undefined)
      || ["province", "lesson", "course", "product", "editionGrade"].some(key => query.has(key))
      || ["stream", "grade"].some(key => query.getAll(key).length !== 1)
      || ["country", "state", "usProduct"].some(key => query.getAll(key).length > 1)
      || ((source === "catalogue" || query.has("state")) && query.get("state") !== state)
      || (query.has("country") && query.get("country") !== "US")
      || (query.has("usProduct") && query.get("usProduct") !== wastewaterProductKey("collection"))) return;
  if (query.has("usProduct") && !wastewaterEdition("collection", state)) return;
  return neweaGrade(query.get("grade"));
}

// NH and VT have free practice but use separate courses, not these outlines.
export function neweaStudyGrade(state: string | undefined, query: URLSearchParams, source: Source = "catalogue") {
  const grade = neweaGuideGrade(state, query, source);
  if (!grade || !state) return;
  const edition = wastewaterEdition("collection", state);
  if (edition && outlineMockProfile(edition.key, grade)) return grade;
}

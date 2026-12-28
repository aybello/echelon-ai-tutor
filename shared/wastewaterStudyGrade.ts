import { hasNeweaPractice } from "./neweaStudyGrade";
import { nyExamProfile } from "./nyExamPrep";
import { wastewaterEdition, wastewaterProductKey, type WastewaterPath, type WastewaterStream } from "./wastewaterPaths";
import { treatmentMockProfile } from "./treatmentGradeMock";
import { outlineMockProfile } from "./outlineGradeMock";
import { sdGeneral, sdMockProfile } from "./sdWastewaterMock";

/** Resolve a display selection within one signed edition, never an access grant. */
export function wastewaterStudyGrade(edition: WastewaterPath, requested: string | null) {
  if (edition.code === "NY") return nyExamProfile("wastewater-" + edition.stream, requested)?.grade;
  if (edition.code === "SD") return sdGeneral(edition.key, requested) ? "general" : sdMockProfile(edition.key, requested)?.grade;
  return treatmentMockProfile(edition.key, requested)?.grade ?? outlineMockProfile(edition.key, requested)?.grade;
}

// Free local quizzes cover one state and stream, not a particular grade.
// Keep the mock selection as a separate return hint. NY and NEWEA have
// their own grade-specific free activities and continue to use "grade".
export function editionReturn(query: URLSearchParams, source: { study?: WastewaterStream; slugState?: string } = {}) {
  const state = source.slugState ?? query.get("state")?.toUpperCase();
  const stream = source.study ?? (query.get("stream") === "wastewater-treatment" ? "treatment"
    : query.get("stream") === "wastewater-collection" ? "collection" : undefined);
  if (!state || !stream || state === "NY" || hasNeweaPractice(state, "wastewater-" + stream)) return;
  const key = source.study ? "grade" : "editionGrade";
  if (query.getAll(key).length !== 1 || query.has(source.study ? "editionGrade" : "grade")
      || ["province", "lesson", "course", "product"].some(k => query.has(k))
      || ["country", "state", "stream", "usProduct"].some(k => query.getAll(k).length > 1)
      || query.has("country") && query.get("country") !== "US"
      || query.has("state") && query.get("state")?.toUpperCase() !== state
      || query.has("stream") && query.get("stream") !== "wastewater-" + stream
      || query.has("usProduct") && (source.study || query.get("usProduct") !== wastewaterProductKey(stream))) return;
  const edition = wastewaterEdition(stream, state);
  if (!edition || edition.code !== state) return;
  const grade = wastewaterStudyGrade(edition, query.get(key));
  if (grade) return { state, stream, grade };
}

export type EditionReturn = ReturnType<typeof editionReturn>;

export function withEditionReturn(href: string, selection: EditionReturn) {
  if (!selection) return href;
  const url = new URL(href, "https://echelon.invalid");
  if (url.origin !== "https://echelon.invalid" || url.pathname !== "/us/courses"
      || url.searchParams.get("state") !== selection.state
      || url.searchParams.get("stream") !== "wastewater-" + selection.stream) return href;
  url.searchParams.set("editionGrade", selection.grade);
  return url.pathname + url.search + url.hash;
}

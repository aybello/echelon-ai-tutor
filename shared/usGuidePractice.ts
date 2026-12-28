import { editionReturn } from "./wastewaterStudyGrade";
// The URL selects a unit within a free guide. Resolve the actual state,
// credentials and lesson against the course catalogue before supplying items.
export function readGuidePractice(search: string) {
  const query = new URLSearchParams(search);
  if (["practice", "state", "stream"].some(k => query.getAll(k).length !== 1)
    || ["grade", "country", "lesson"].some(k => query.getAll(k).length > 1)
    || query.has("province") || query.has("usProduct")
    || query.has("country") && query.get("country") !== "US") return;
  const match = /^guide-([1-4])$/.exec(query.get("practice") ?? "");
  return match ? Number(match[1]) : undefined;
}

function context(search: string) {
  const query = new URLSearchParams(search);
  const clean = new URLSearchParams();
  for (const key of ["state", "stream", "lesson", "grade"]) {
    if (key === "grade" && query.has("editionGrade")) continue;
    const value = query.get(key);
    if (value && query.getAll(key).length === 1) clean.set(key, value);
  }
  const selection = editionReturn(query);
  if (selection) {
    clean.set("state", selection.state);
    clean.set("editionGrade", selection.grade);
  }
  return clean;
}

export function guidePracticeHref(search: string, index = 1) {
  const query = context(search);
  query.set("practice", "guide-" + index);
  return "/us/courses?" + query;
}

export function backToGuideHref(search: string) {
  const query = context(search);
  const anchor = !query.has("lesson") ? "free-study"
    : query.get("stream")?.startsWith("water-") ? "water-unit-" + (readGuidePractice(search) ?? 1)
    : "free-exercises";
  return "/us/courses?" + query + "#" + anchor;
}

// These are local introductions to two shared practice banks. None establishes
// exam equivalence, a new SKU or an additional right to paid content.
export const waterPracticeRoutes = [
  { id: "mdTreatment", state: "MD", stream: "water-treatment", courseKey: "abc-water-treatment", title: "Maryland treatment processes", scope: "Compare Maryland plant classifications and practice treatment calculations." },
  { id: "nhTreatment", state: "NH", stream: "water-treatment", courseKey: "abc-water-treatment", title: "New Hampshire treatment", scope: "Explore the treatment grades and practice plant operations. Grade I-A is separate." },
  { id: "nhDistribution", state: "NH", stream: "water-distribution", courseKey: "abc-water-distribution", title: "New Hampshire distribution", scope: "Explore distribution grades and practice network operations. Grade I-A is separate." },
  { id: "vaDistribution", state: "VA", stream: "water-distribution", courseKey: "abc-water-distribution", title: "Virginia distribution operations", scope: "Practical skills only. Virginia may consider distribution experience for Waterworks Classes 5 and 6. This is not a separate license or a class exam match." },
] as const;

export type WaterPracticeRoute = typeof waterPracticeRoutes[number];

export function waterPracticeForCourse(state?: string | null, courseKey?: string | null) {
  return waterPracticeRoutes.find(route => route.state === state && route.courseKey === courseKey);
}

export function waterPracticeHref(route: WaterPracticeRoute) {
  return `/us/courses?state=${route.state}&stream=${route.stream}&lesson=${route.courseKey}`;
}

export function waterPracticeFromQuery(query: URLSearchParams) {
  if (["state", "stream", "lesson"].some(key => query.getAll(key).length !== 1)) return undefined;
  if (["province", "grade", "usProduct"].some(key => query.has(key))
    || query.getAll("country").length > 1 || (query.has("country") && query.get("country") !== "US")) return undefined;
  const route = waterPracticeForCourse(query.get("state"), query.get("lesson"));
  return route && route.stream === query.get("stream") ? route : undefined;
}

/** A deep link into a shared bank may omit state or originate outside a local guide. */
export function waterPracticeContext(search: string, courseKey?: string) {
  const query = new URLSearchParams(search);
  if (query.has("province") || query.getAll("state").length !== 1
    || query.getAll("country").length !== 1 || query.get("country") !== "US") return undefined;
  return waterPracticeForCourse(query.get("state"), courseKey);
}

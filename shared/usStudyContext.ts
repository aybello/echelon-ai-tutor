import { usStateIdentity, type USStateCode } from "./usStateNames";
import { resolveCourseKey } from "./courseRegistry";
import { hasNovaScotiaProvince } from "./novaScotiaPreparation";
export function readUSStudyContext(search: string) {
  const query = new URLSearchParams(search);
  const identity = usStateIdentity(query.get("state"));
  const isUS = query.get("country") === "US" && !hasNovaScotiaProvince(query);
  return { isUS, state: isUS ? identity : undefined };
}
/** Context affects labels and links, never purchases, banks, currency or entitlements. */
export function withUSStudyContext(path: string, productKey: string | null | undefined, search: string): string {
  // Shared WPI courses carry US context when a US learner is studying with
  // them. Dedicated US courses are US courses by definition, so they carry it
  // as well. Ontario courses never do.
  const family = resolveCourseKey(productKey ?? "")?.examFamily;
  if (family !== "western" && family !== "us-wpi" && family !== "us-state") return path;
  const context = readUSStudyContext(search);
  if (!context.isUS) return path;
  const url = new URL(path, "https://echelon.invalid");
  if (url.origin !== "https://echelon.invalid" || hasNovaScotiaProvince(url.searchParams)) return path;
  url.searchParams.delete("province");
  url.searchParams.set("country", "US");
  if (context.state) url.searchParams.set("state", context.state.code);
  else url.searchParams.delete("state");
  return `${url.pathname}${url.search}${url.hash}`;
}
export function usCatalogueHref(state?: USStateCode) {
  return state ? `/us/courses?state=${state}` : "/us/courses";
}

/** Advisory Tutor payload only; the server independently validates course/state matching. */
export function readTutorStudyLocale(courseKey: string, search: string): { usCountry?: "US"; usState?: string } {
  const family = resolveCourseKey(courseKey)?.examFamily;
  if (family !== "western" && family !== "us-wpi" && family !== "us-state") return {};
  const context = readUSStudyContext(search);
  if (!context.isUS && family === "western") return {};
  return { usCountry: "US", ...(context.state ? { usState: context.state.code } : {}) };
}

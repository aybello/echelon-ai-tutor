import { US_STATE_NAMES, usStateIdentity, type USStateCode } from "./usStateNames";
import { resolveCourseKey } from "./courseRegistry";
import { hasNovaScotiaProvince } from "./novaScotiaPreparation";

/** Validate public checkout context before trusting a component or request hint.
 * State-page paths win over one stale state value, never over duplicates or an
 * explicit non-US country. BC is only the legacy WPI tab on US /pricing links. */
export function isPublicUSCheckoutContext(url: Pick<URL, "pathname" | "searchParams">, studyState?: string): boolean {
  const query = url.searchParams;
  const countries = query.getAll("country");
  const states = query.getAll("state");
  if (countries.length > 1 || (countries.length === 1 && countries[0] !== "US") || states.length > 1) return false;
  if (query.has("province") && (url.pathname !== "/pricing" || countries[0] !== "US"
    || query.getAll("province").length !== 1 || query.get("province") !== "BC")) return false;
  const slug = /^\/us\/states\/([a-z-]+)\/?$/.exec(url.pathname)?.[1];
  const pathState = US_STATE_NAMES.find(state => state.slug === slug)?.code;
  if (!countries.length && !/^\/us\/courses\/?$/.test(url.pathname) && !pathState) return false;
  const publicState = pathState ?? states[0];
  return !studyState || publicState === undefined || publicState === studyState;
}

export function readUSStudyContext(search: string) {
  const query = new URLSearchParams(search);
  const identity = usStateIdentity(query.get("state"));
  const isUS = query.get("country") === "US" && !hasNovaScotiaProvince(query);
  return { isUS, state: isUS ? identity : undefined };
}
/** Display an explicitly selected market on shared courses, defaulting to the
 * public site. This is presentation only and cannot authorize a payment. */
export function preferUSCourseView(search: string, usHost: boolean): boolean {
  const query = new URLSearchParams(search);
  return readUSStudyContext(search).isUS || (usHost && !query.has("province") && !query.has("country"));
}

// Match storage IDs, not product aliases. U.S.-only banks and Canadian
// curricula are outside this shared practice selection.
export function isSharedUSBank(bank: string) {
  return /^wpi-class(?:[1-4]-wastewater(?:-coll)?|[2-4]-water(?:-dist)?)$/.test(bank);
}

/** This link helper carries study context without changing checkout or entitlements. */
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

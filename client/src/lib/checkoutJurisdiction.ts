import { sharedWpiCheckoutState, validSharedWpiCheckoutQuery } from "@shared/funnelNavigation";
import type { ExamFamily } from "@shared/courseRegistry";
import { hasNovaScotiaProvince, isDedicatedUSStudyPath, isDedicatedUSStudySite, isNovaScotiaCourseSupported } from "@shared/novaScotiaPreparation";
import { PROVINCE_STORAGE_KEY } from "@/hooks/useProvince";

export const CANADIAN_JURISDICTIONS = ["ON", "BC", "AB", "SK", "MB", "NS"] as const;
export type CanadianJurisdiction = typeof CANADIAN_JURISDICTIONS[number];

function parseJurisdiction(value?: string | null): CanadianJurisdiction | undefined {
  const normalized = value?.trim().toUpperCase();
  return CANADIAN_JURISDICTIONS.find((province) => province === normalized);
}

/** Uses the URL first, then the learner's saved province for direct or bookmarked course pages. */
export function readCheckoutJurisdiction(search: string, storedProvince?: string | null): CanadianJurisdiction | undefined {
  const query = new URLSearchParams(search);
  if (hasNovaScotiaProvince(query)) return "NS";
  const fromRoute = parseJurisdiction(query.get("province"));
  if (fromRoute) return fromRoute;
  if (storedProvince !== undefined) return parseJurisdiction(storedProvince);
  try {
    return parseJurisdiction(window.localStorage.getItem(PROVINCE_STORAGE_KEY));
  } catch {
    return undefined;
  }
}

/** Send only a single verified public state when the browser omits Referer. */
export function sharedWpiCheckoutSelection(productKey: string, search?: string) {
  const query = new URLSearchParams(search);
  if (!validSharedWpiCheckoutQuery(query, globalThis.window?.location?.pathname)) return;
  const studyState = sharedWpiCheckoutState(productKey, query.get("state"), globalThis.window?.location?.host);
  return studyState ? { studyState } : undefined;
}

/** The app's course guard runs before a quiz, mock or study tool is mounted. */
export function studyRouteJurisdiction(pathname: string, search: string, savedProvince: string | null, authority?: string) {
  const saved = parseJurisdiction(savedProvince) === "NS" && isDedicatedUSStudyPath(pathname, authority) ? null : savedProvince;
  return readCheckoutJurisdiction(search, saved);
}

/** Study labels alone cannot remove a Nova Scotia restriction. */
export function readIndividualCheckoutContext(search: string, family?: ExamFamily, courseKey?: string) {
  const query = new URLSearchParams(search);
  const usCourse = family === "us-state" || family === "us-wpi";
  const usStudy = family === "western" && query.get("country") === "US";
  const isUSStudy = (usCourse || usStudy) && !hasNovaScotiaProvince(query);
  // A shared WPI course is still the same paid product. Keep the provincial
  // ceiling on restricted streams even when the URL requests US labels.
  const supportedShared = usStudy && isNovaScotiaCourseSupported(courseKey ?? query.get("product") ?? "");
  const ignorePreference = isDedicatedUSStudySite(family, globalThis.window?.location?.host) || supportedShared;
  return { isUSStudy, jurisdiction: readCheckoutJurisdiction(search, ignorePreference ? null : undefined) };
}

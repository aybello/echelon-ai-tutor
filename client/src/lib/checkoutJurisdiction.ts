import type { ExamFamily } from "@shared/courseRegistry";
import { PROVINCE_STORAGE_KEY } from "@/hooks/useProvince";

export const CANADIAN_JURISDICTIONS = ["ON", "BC", "AB", "SK", "MB", "NS"] as const;
export type CanadianJurisdiction = typeof CANADIAN_JURISDICTIONS[number];

function parseJurisdiction(value?: string | null): CanadianJurisdiction | undefined {
  const normalized = value?.trim().toUpperCase();
  return CANADIAN_JURISDICTIONS.find((province) => province === normalized);
}

/** Uses the URL first, then the learner's saved province for direct or bookmarked course pages. */
export function readCheckoutJurisdiction(search: string, storedProvince?: string | null): CanadianJurisdiction | undefined {
  const fromRoute = parseJurisdiction(new URLSearchParams(search).get("province"));
  if (fromRoute) return fromRoute;
  if (storedProvince !== undefined) return parseJurisdiction(storedProvince);
  try {
    return parseJurisdiction(window.localStorage.getItem(PROVINCE_STORAGE_KEY));
  } catch {
    return undefined;
  }
}

/** A saved Canadian preference does not belong to a US study session. Keep explicit province restrictions. */
export function readIndividualCheckoutContext(search: string, family?: ExamFamily) {
  const usCourse = family === "us-state" || family === "us-wpi";
  const usStudy = family === "western" && new URLSearchParams(search).get("country") === "US";
  const isUSStudy = usCourse || usStudy;
  return { isUSStudy, jurisdiction: readCheckoutJurisdiction(search, isUSStudy ? null : undefined) };
}

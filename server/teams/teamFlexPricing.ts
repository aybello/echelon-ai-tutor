import {
  calculateBlendedDiscount,
  COURSE_PASS_BAND_PRICES,
  isValidCoursePassTerm,
  type CoursePassBandPrices,
  type CoursePassTerm,
} from "../../shared/pricingCatalogue";

export type TeamFlexTermMonths = CoursePassTerm;
export const isValidFlexTerm = isValidCoursePassTerm;

/** Public pricing uses the same six-month catalogue as the order builder. */
export const TEAM_PRICES_CAD: Record<string, Record<string, CoursePassBandPrices>> = {
  ontario: {
    oit: COURSE_PASS_BAND_PRICES[4900],
    class1: COURSE_PASS_BAND_PRICES[9900],
    class2: COURSE_PASS_BAND_PRICES[14900],
    class3: COURSE_PASS_BAND_PRICES[24900],
    class4: COURSE_PASS_BAND_PRICES[29900],
    wqa: COURSE_PASS_BAND_PRICES[14900],
  },
  western: {
    class1: COURSE_PASS_BAND_PRICES[14900],
    class2: COURSE_PASS_BAND_PRICES[19900],
    class3: COURSE_PASS_BAND_PRICES[24900],
    class4: COURSE_PASS_BAND_PRICES[29900],
  },
};

// Preserve the existing one-time 90-day retake fees independently of new-sale terms.
const RETAKE_EXTENSION_CENTS: Record<string, Record<string, number>> = {
  ontario: { oit: 975, class1: 1475, class2: 2225, class3: 3725, class4: 4475, wqa: 2225 },
  western: { class1: 2225, class2: 2975, class3: 3725, class4: 4475 },
};

export const FLEX_VOLUME_TIERS = [
  { min: 1, max: 9, rate: 0 },
  { min: 10, max: 24, rate: 0.10 },
  { min: 25, max: 49, rate: 0.15 },
  { min: 50, max: null, rate: 0.20 },
] as const;

/**
 * The effective blended discount across the complete order. It is derived from
 * the graduated-band calculation so adding a licence cannot lower the price of
 * licences already ordered.
 */
export function getTeamFlexVolumeDiscount(totalLicences: number): number {
  return calculateBlendedDiscount(totalLicences);
}

export function getCourseKeyPricingBand(courseKey: string): {
  examFamily: "ontario" | "western";
  pricingBand: string;
  courseLevel: number | null;
} {
  // Limited System Surface Water is priced like OIT (CA$49 individual pass).
  if (courseKey === "oit" || courseKey === "oit-ww" || courseKey === "limited-surface-water") {
    return { examFamily: "ontario", pricingBand: "oit", courseLevel: null };
  }
  if (courseKey === "wqa") {
    return { examFamily: "ontario", pricingBand: "wqa", courseLevel: null };
  }
  if (courseKey.startsWith("class") && !courseKey.startsWith("wpi-")) {
    const levelMatch = courseKey.match(/class(\d)/);
    if (!levelMatch) throw new Error(`Unknown Ontario course key: ${courseKey}`);
    const level = Number(levelMatch[1]);
    return { examFamily: "ontario", pricingBand: `class${level}`, courseLevel: level };
  }
  if (courseKey.startsWith("wpi-")) {
    const levelMatch = courseKey.match(/class(\d)/);
    if (!levelMatch) throw new Error(`Unknown Western course key: ${courseKey}`);
    const level = Number(levelMatch[1]);
    return { examFamily: "western", pricingBand: `class${level}`, courseLevel: level };
  }
  throw new Error(`Unknown course key: ${courseKey}. Cannot determine pricing band.`);
}

export function getFlexListPrice(
  examFamily: string,
  pricingBand: string,
  termMonths: TeamFlexTermMonths,
): number {
  const familyPrices = TEAM_PRICES_CAD[examFamily];
  if (!familyPrices) throw new Error(`Unknown exam family: ${examFamily}`);
  const bandPrices = familyPrices[pricingBand];
  if (!bandPrices) throw new Error(`Unknown pricing band: ${pricingBand} for ${examFamily}`);
  if (!isValidFlexTerm(termMonths)) throw new Error("New Teams Flex passes require a six-month term.");
  return bandPrices.sixMonthCents;
}

export function getRetakeExtensionPrice(examFamily: string, pricingBand: string): number {
  const fee = RETAKE_EXTENSION_CENTS[examFamily]?.[pricingBand];
  if (typeof fee !== "number") throw new Error(`Unknown retake pricing band: ${examFamily}/${pricingBand}`);
  return fee;
}

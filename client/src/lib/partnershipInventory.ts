import { resolveCourseKey } from "@shared/courseRegistry";

type ProductCount = { key: string; questionCount: number };

// Public stripe.getCommercialAvailability results on 2026-12-18, checked by
// questionBankKey on both Echelon sites. Only use with a visible date.
const snapshot = { questions: 66_898, banks: 157, canada: 36_956, us: 29_942, live: false };

export function partnershipInventory(products: readonly ProductCount[] | undefined) {
  if (!products?.length) return snapshot;
  const counts = new Map<string, number>();
  let canada = 0;
  let us = 0;
  for (const { key, questionCount } of products) {
    const course = resolveCourseKey(key);
    if (!course?.isActive || !Number.isSafeInteger(questionCount) || questionCount <= 0) return snapshot;
    if (course.track === "construction-electrician") continue;
    const bank = course.questionBankKey;
    if (counts.has(bank)) {
      if (counts.get(bank) !== questionCount) return snapshot;
      continue;
    }
    counts.set(bank, questionCount);
    if (course.provinceOrRegion === "united-states") us += questionCount;
    else canada += questionCount;
  }
  if (!counts.size) return snapshot;
  return { questions: canada + us, banks: counts.size, canada, us, live: true };
}

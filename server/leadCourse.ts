import { resolveQuizGateOffer } from "../shared/checkoutOffer";
import { resolveCourseKey } from "../shared/courseRegistry";
import { buildPricingHref } from "../shared/funnelNavigation";
import { US_SHARED_WPI_PRICES } from "../shared/products";
import { SITE_ORIGINS } from "../shared/sitePolicy";

/** Use the canonical storefront for both links and language in study-plan mail. */
export function leadEmailSite(offerUrl: string) {
  const us = offerUrl.startsWith(SITE_ORIGINS.US + "/");
  const origin = us ? SITE_ORIGINS.US : SITE_ORIGINS.CA;
  return { origin, hostname: new URL(origin).hostname, lang: us ? "en-US" : "en-CA" } as const;
}

// trialEmails.source is a 32-character column. Store a stable, unique alias
// for longer catalog entries. Accept the truncated value on old rows only.
export const PA_GENERAL_KEY = "pa-wastewater-treatment-part1-general";
const PA_GENERAL_SOURCE = "us:pa-ww-part1-general";

// Dedicated US courses already have distinct keys. Shared WPI leads need a
// storefront hint for the later offer. All marked keys fit the 32-char column.
export function leadCourseSource(key: string, usSite: boolean): string {
  if (key === PA_GENERAL_KEY) return PA_GENERAL_SOURCE;
  return usSite && Object.hasOwn(US_SHARED_WPI_PRICES, key) ? `us:${key}` : key;
}

/** Use the same regional offer in a requested study plan and its follow-ups. */
export function resolveLeadCourse(source: string) {
  const sharedUS = source.startsWith("us:") && Object.hasOwn(US_SHARED_WPI_PRICES, source.slice(3));
  const key = source === PA_GENERAL_SOURCE || source === PA_GENERAL_KEY.slice(0, 32)
    ? PA_GENERAL_KEY : sharedUS ? source.slice(3) : source;
  const course = resolveCourseKey(key);
  const us = sharedUS || course?.examFamily === "us-state" || course?.examFamily === "us-wpi";
  const site = us ? SITE_ORIGINS.US : SITE_ORIGINS.CA;
  const offer = resolveQuizGateOffer(key, us);
  const path = us ? buildPricingHref(key, undefined, "country=US")
    : course?.examFamily === "qc-state" ? "/quebec#qc-certificats"
    : offer.available || course ? `/pricing?course=${encodeURIComponent(key)}` : "/pricing";
  return {
    courseLabel: course?.displayName ?? (offer.available ? offer.productName : "your operator exam"),
    courseUrl: course ? site + course.quizPath + (sharedUS ? "?country=US" : "") : undefined,
    offerUrl: site + path,
    priceLabel: offer.available ? offer.priceLabel : undefined,
  };
}

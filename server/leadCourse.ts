import { resolveQuizGateOffer } from "../shared/checkoutOffer";
import { resolveCourseKey } from "../shared/courseRegistry";
import { buildPricingHref } from "../shared/funnelNavigation";
import { US_SHARED_WPI_PRICES } from "../shared/products";
import { SITE_ORIGINS } from "../shared/sitePolicy";

// Dedicated US courses already have distinct keys. Shared WPI leads need a
// storefront hint for the later offer. All marked keys fit the 32-char column.
export function leadCourseSource(key: string, usSite: boolean): string {
  return usSite && Object.hasOwn(US_SHARED_WPI_PRICES, key) ? `us:${key}` : key.slice(0, 32);
}

/** Use the same regional offer in a requested study plan and its follow-ups. */
export function resolveLeadCourse(source: string) {
  const sharedUS = source.startsWith("us:") && Object.hasOwn(US_SHARED_WPI_PRICES, source.slice(3));
  const key = sharedUS ? source.slice(3) : source;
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

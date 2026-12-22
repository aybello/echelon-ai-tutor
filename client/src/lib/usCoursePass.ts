import type { CourseEntry } from "@shared/courseRegistry";
import { getActiveIndividualProductByKey, usPricedProduct, US_WASTEWATER_PRODUCTS } from "@shared/products";
import { getReleasedUSProduct } from "@shared/usCommercialRelease";
import { sharedUSCourses, type USStateConfig } from "@shared/usExamRouting";

// The US offer keeps the shared course key and uses its USD tier. State practice
// banks still require a separately approved commercial release.
export function usCatalogueProduct(course: CourseEntry) {
  if (!course.isActive) return undefined;
  if (course.courseKey === "us-texas-class-d-water"
    || sharedUSCourses().some(item => item.courseKey === course.courseKey)) {
    return usPricedProduct(getActiveIndividualProductByKey(course.courseKey));
  }
  return usPricedProduct(US_WASTEWATER_PRODUCTS.find(item => item.key === course.courseKey) ?? getReleasedUSProduct(course.courseKey));
}

// The caller has already resolved this course against the selected state and
// stream. Preserve the stream, especially for the combined Texas Class D course.
export function usCataloguePassHref(course: CourseEntry, state?: USStateConfig, stream: string = course.track) {
  const query = new URLSearchParams({ country: "US" });
  if (state) query.set("state", state.code);
  query.set("stream", stream);
  query.set("usProduct", course.courseKey);
  return `/us/courses?${query}#course-prices`;
}

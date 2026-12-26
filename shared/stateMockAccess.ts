import { isPaCourse } from "./pennsylvaniaSession";

// These paid courses support a verified OTP cookie or a restored pass even
// when this device has no email hint. The server still checks each grant.
export function usesStateMockAccess(courseKey: string) {
  return courseKey === "mi-wastewater-treatment" || courseKey === "nc-water-treatment"
    || courseKey === "us-texas-class-d-water"
    || courseKey === "il-water-supply" || courseKey === "ks-water-supply"
    || courseKey === "mn-water-supply" || courseKey === "abc-water-distribution"
    || courseKey === "us-class1-water" || courseKey === "us-class1-water-dist" || isPaCourse(courseKey);
}

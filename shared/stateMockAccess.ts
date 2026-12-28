import { resolveCourseKey } from "./courseRegistry";
import { isSharedUSBank } from "./usStudyContext";
import { statePracticeBank } from "./pennsylvaniaBanks";
import { isPaCourse } from "./pennsylvaniaSession";

// The purchase gate also wraps non-exam tools. Keep its existing refetch
// behavior independent of which mocks support a restored owner.
export function usesFreshPurchaseGate(courseKey: string) {
  return courseKey === "mi-wastewater-treatment" || courseKey === "nc-water-treatment"
    || courseKey === "us-texas-class-d-water"
    || courseKey === "il-water-supply" || courseKey === "ks-water-supply"
    || courseKey === "mn-water-supply" || courseKey === "abc-water-distribution"
    || courseKey === "us-class1-water" || courseKey === "us-class1-water-dist" || isPaCourse(courseKey);
}

// All dedicated state banks use the same signed owner recovery. The registry
// identifies the flow only. It never establishes entitlement to any course.
function usesStateMockAccess(courseKey: string) {
  return !!statePracticeBank(courseKey) || courseKey === "us-texas-class-d-water"
    || courseKey === "us-class1-water" || courseKey === "us-class1-water-dist";
}

// The checkout product can differ from the storage bank, e.g. WPI collection.
// An alias may locate a bank but must never establish an ownership scope.
export function usesVerifiedMockPass(key: string) {
  const course = resolveCourseKey(key);
  return !!course?.isActive && course.courseKey === key
    && (usesStateMockAccess(key) || isSharedUSBank(course.questionBankKey));
}

// Those originally supporting signed migration can also reconcile hinted and
// legacy guest slots. Other courses keep the established signed-in path.
export function migratesMockDrafts(key: string) {
  return usesFreshPurchaseGate(key) || key === "abc-water-treatment"
    || key === "fl-wastewater-treatment" || key === "in-wastewater-treatment";
}

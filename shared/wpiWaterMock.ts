import { getCourseByKey } from "./courseRegistry";
import { getStateByCode, matchedUSCourses, usLocalExamLabel } from "./usExamRouting";
import { wpiWaterTargets } from "./missouriWaterMock";

// Numeric grades here are WPI classes. The catalogue owns the state crosswalk
// and Missouri cutover. US Class I has its own separately governed selectors.
const waterStates = ["AK", "AL", "AZ", "CT", "GA", "MO", "MT", "OH", "SC", "VA", "WA"] as const;

export function wpiWaterMock(courseKey: string, code?: string, now?: Date) {
  const stateCode = waterStates.find(value => value === code);
  if (!stateCode || !/^wpi-class[234]-water(-dist)?$/.test(courseKey)) return;
  const state = getStateByCode(stateCode);
  const course = getCourseByKey(courseKey);
  if (!state || !course || !matchedUSCourses(state, course.track, now).some(item => item.courseKey === courseKey)) return;

  const targets = wpiWaterTargets(courseKey, stateCode === "GA");
  if (!targets) return;
  const label = usLocalExamLabel(state, course, now);
  return {
    stateCode, name: state.name + " " + (label ?? course.displayName), targets,
    // Georgia's Board links the earlier ABC series. Use its totals only.
    calculations: stateCode === "GA" ? (course.classLevel === 3 ? 12 : 15) : undefined,
    edition: stateCode === "GA" ? "ABC (April 2023 reprint)" : "2025 WPI",
    combinesEquipment: false, classFourOverride: false,
    fourHourExam: stateCode === "SC" && course.classLevel === 4,
    topicFor: ({ module }: { module: string }) => Object.hasOwn(targets, module) ? module : null,
  } as const;
}

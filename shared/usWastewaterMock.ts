import { getCourseByKey } from "./courseRegistry";
import { getStateByCode, usLocalExamLabel } from "./usExamRouting";
import { regionalWastewaterOutline, historicalWastewaterOutline, hasLocalWastewaterStudy } from "./usWastewaterRegionalOutline";
import { usWastewaterOutline } from "./usWastewaterOutline";

// The two Utah banks are dedicated courses. Shared WPI courses require
// a supported state and grade, except treatment IV which already uses 110.
export function wastewaterMockFormat(courseKey: string, studyState?: string): {
  count: 110; scoredCount: 100; pretestState?: "OR" | "NV" | "UT";
} | undefined {
  const format = { count: 110, scoredCount: 100 } as const;
  if (courseKey === "wpi-class4-wastewater") return format;
  if (courseKey === "ut-wastewater-treatment" || courseKey === "ut-wastewater-collection")
    return { ...format, pretestState: "UT" as const };
  if ((studyState === "OR" || studyState === "NV") && usWastewaterMock(courseKey, studyState))
    return { ...format, pretestState: studyState };
}

// Exact labels observed in the learner-facing metadata, 19 Dec 2026. These
// group subject areas for independent practice. They cannot assign cognitive,
// calculation or objective credits in a governed blueprint.
const safety = ["Security, Safety & Administrative Procedures", "Safety & Admin", "Safety & Regulations"];
const labels: Record<"wastewater-treatment" | "wastewater-collection", Record<string, string[]>> = {
  "wastewater-treatment": {
    "Equipment": ["Equipment Evaluation, Maintenance & Operation", "Equipment Operation & Maintenance"],
    "Treatment processes": ["Treatment Process Evaluation & Adjustment", "Treatment Process"],
    "Laboratory analysis": ["Laboratory Analysis"],
    "Safety, security and administration": safety,
  },
  "wastewater-collection": {
    "Equipment": ["Equipment Operation, Evaluation & Maintenance", "Equipment Operation & Maintenance"],
    "Sewer operation and repair": ["Collection System O&M & Restoration"],
    "Lift stations": ["Lift Station Operation & Maintenance", "Lift Station Operation and Maintenance"],
    "Monitoring and adjustment": ["Collection System Monitoring, Evaluation & Adjustment", "Collection System Monitoring & Evaluation"],
    "Safety, security and administration": safety,
  },
};

export function usWastewaterMock(courseKey: string, stateCode?: string, now?: Date) {
  if (stateCode !== "AK" && stateCode !== "AZ" && stateCode !== "MO"
    && stateCode !== "AL" && stateCode !== "MT" && stateCode !== "TN" && !hasLocalWastewaterStudy(stateCode)) return;
  const course = getCourseByKey(courseKey);
  if (!course) return;
  const stream = course.track;
  if (stream !== "wastewater-treatment" && stream !== "wastewater-collection") return;
  const grade = course.classLevel;
  if (grade !== 1 && grade !== 2 && grade !== 3 && grade !== 4) return;
  const state = getStateByCode(stateCode);
  const level = usLocalExamLabel(state, course, now);
  if (!state || !level) return;
  const historical = stateCode === "NV" || stateCode === "GA" || stateCode === "MT";
  // Montana DEQ's Class 1C link points to the 2022 Class II reprint.
  // Its page 3 totals agree with the later reprint. No other MT grade uses it.
  const regional = stateCode === "MT"
    ? stream === "wastewater-treatment" && grade === 2
      ? { ...historicalWastewaterOutline(stream, grade), edition: "ABC (2022 reprint)" } : undefined
    : historical ? regionalWastewaterOutline(stateCode, courseKey) : undefined;
  if (historical && !regional) return;
  const { topics, calculations } = regional ?? usWastewaterOutline(stream, grade);
  // The shared bank does not separate the two equipment areas in the
  // historical treatment outline. Only the combined target is enforceable.
  const commonName: Record<string, string> = {
    "Equipment operation": "Equipment",
    "Equipment evaluation and maintenance": "Equipment",
    "Equipment operation and maintenance": "Equipment",
    "Treatment process monitoring and adjustment": "Treatment processes",
    "System monitoring and adjustment": "Monitoring and adjustment",
  };
  const targets: Record<string, number> = {};
  const byModule = new Map<string, string>();
  for (const topic of topics) {
    const name = commonName[topic.name] ?? topic.name;
    targets[name] = (targets[name] ?? 0) + topic.count;
    for (const label of labels[stream][name]) byModule.set(label, name);
  }
  return {
    stateCode, name: state.name + " " + level, targets, calculations,
    edition: regional?.edition ?? "2025 WPI",
    combinesEquipment: historical && stream === "wastewater-treatment",
    classFourOverride: historical && grade === 4,
    fourHourExam: stream === "wastewater-treatment" && (stateCode === "MS" || (stateCode === "SC" && grade === 4)),
    topicFor: (item: { module: string }) => byModule.get(item.module) ?? null,
  } as const;
}

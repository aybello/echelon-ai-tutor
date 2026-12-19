import { getCourseByKey } from "./courseRegistry";
import { getStateByCode, usLocalExamLabel } from "./usExamRouting";
import { usWastewaterOutline } from "./usWastewaterOutline";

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

export function usWastewaterMock(courseKey: string, stateCode?: string) {
  if (stateCode !== "AK" && stateCode !== "AZ") return;
  const course = getCourseByKey(courseKey);
  if (!course) return;
  const stream = course.track;
  if (stream !== "wastewater-treatment" && stream !== "wastewater-collection") return;
  const grade = course.classLevel;
  if (grade !== 1 && grade !== 2 && grade !== 3 && grade !== 4) return;
  const state = getStateByCode(stateCode);
  const level = usLocalExamLabel(state, course);
  if (!state || !level) return;
  const { topics } = usWastewaterOutline(stream, grade);
  const targets: Record<string, number> = {};
  const byModule = new Map<string, string>();
  for (const topic of topics) {
    targets[topic.name] = topic.count;
    for (const label of labels[stream][topic.name]) byModule.set(label, topic.name);
  }
  return {
    stateCode, name: state.name + " " + level, targets,
    topicFor: (item: { module: string }) => byModule.get(item.module) ?? null,
  } as const;
}

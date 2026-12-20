/** Study outlines linked by NYWEA. These describe reference materials, not a state exam crosswalk. */
export const nyMockVersion = "ny-outline-2026-12-v2";
export type NYTrack = "nonactivated" | "activated" | "collection";
export const nyWaterGrades = {
  "water-treatment": ["C", "IIB", "IB", "IIA", "IA"],
  "water-distribution": ["C", "D"],
} as const;

export function nyWaterGrade(stream: string | null | undefined, requested?: string | null) {
  if (stream !== "water-treatment" && stream !== "water-distribution") return;
  return nyWaterGrades[stream].find(g => g === requested?.trim().toUpperCase());
}

export function nyWaterQuizGrade(stream: keyof typeof nyWaterGrades, query: URLSearchParams) {
  if (query.get("country") !== "US" || query.get("state") !== "NY" || query.has("province") ||
    ["country", "state", "grade"].some(key => query.getAll(key).length !== 1)) return;
  return nyWaterGrade(stream, query.get("grade"));
}

const safety = "Safety, security and administration";
const outlines = {
  nonactivated: {
    areas: ["Equipment upkeep", "Equipment operation", "Process control", "Lab analysis", safety],
    weights: [[25,25,30,10,10], [20,25,30,15,10], [20,25,30,15,10], [15,20,35,20,10]],
    // The earlier reference gives totals of 10/12/15/18 only. The split is
    // an Echelon study design, never presented as a published sub-quota.
    math: [[1,2,4,2,1], [1,3,5,2,1], [1,4,6,3,1], [2,5,7,3,1]],
  },
  activated: {
    areas: ["Equipment operation and upkeep", "Process control", "Lab analysis", safety],
    weights: [[39,38,10,13], [37,40,10,13], [30,40,15,15], [28,42,15,15]],
    math: [[0,9,1,0], [2,6,3,1], [4,5,4,1], [7,4,0,5]],
  },
  collection: {
    areas: ["Equipment", "Sewer operation and repair", "Lift stations", "System monitoring", safety],
    weights: [[27,27,18,14,14], [25,25,18,16,16], [23,24,18,18,17], [23,23,16,20,18]],
    math: [[4,3,2,0,1], [1,4,5,0,0], [1,3,4,4,0], [3,5,1,0,7]],
  },
};

export function nyExamProfile(stream: string, requested?: string | null) {
  const grade = requested?.trim().toUpperCase();
  if (!grade || !/^[1-4]A?$/.test(grade)) return;
  if (stream !== "wastewater-collection" && stream !== "wastewater-treatment") return;
  const collection = stream === "wastewater-collection";
  if (collection && grade.endsWith("A")) return;
  const track: NYTrack = collection ? "collection" : grade.endsWith("A") ? "activated" : "nonactivated";
  const { areas, weights, math } = outlines[track];
  const level = Number(grade[0]);
  const topics = areas.map((area, index) => ({
    area, count: weights[level-1][index], math: math[level-1][index],
  }));
  // NYWEA specifies ten pretest items for voluntary collections and 1A–3A.
  // Grade 4A, like Grades 1–4, has only the 100 scored items.
  const unscored = collection || (track === "activated" && level < 4) ? 10 : 0;
  return { stream, grade, track, level, topics, math: topics.reduce((sum, item) => sum + item.math, 0),
    questions: 100 + unscored, unscored };
}
export type NYExamProfile = NonNullable<ReturnType<typeof nyExamProfile>>;

// Utah DDW Study Help, “Choosing a Grade Level to Test For”.
// https://deq.utah.gov/ddw/study-help
// These are topic counts, not separate minimum scores or calculation quotas.
export const utahTreatmentGrades = ["UT-T1", "UT-T2", "UT-T3", "UT-T4"] as const;
export type UtahTreatmentGrade = typeof utahTreatmentGrades[number];

function utah(math: number, operations: number, rules: number, pumps: number, feed: number, safety: number) {
  return {
    Math: math, "Operation and maintenance": operations, Rules: rules,
    Pumps: pumps, "Chemical feed": feed, "Safety and security": safety,
  };
}

export const utahTreatmentTargets = {
  "UT-T1": utah(15, 25, 15, 10, 15, 20),
  "UT-T2": utah(15, 23, 20, 14, 14, 14),
  "UT-T3": utah(15, 26, 20, 14, 15, 10),
  "UT-T4": utah(17, 25, 23, 10, 15, 10),
} as const satisfies Record<UtahTreatmentGrade, ReturnType<typeof utah>>;
export const utahDistributionD1 = utah(15, 22, 19, 13, 15, 16);

// California State Water Board, Preparing for the Water Treatment Grade 5
// Exam, rev. January 22, 2026. This grade has no column in the written outline.
export const californiaOral = {
  grade: "T5", count: 6, hours: 0.5,
  source: "https://www.waterboards.ca.gov/drinking_water/certlic/occupations/documents/2026/t5-exam-description.pdf",
} as const;

/** Public formats only. The server owns the reserved items, draw and grade. */
export const treatmentMockVersion = "treatment-grades-2026-12-v1";
export type TreatmentMockProfile = {
  key: string;
  grade: string;
  label: string;
  questions: number;
  passPercent: number;
  durationMinutes: number;
  topics: readonly { area: string; count: number }[];
};

// NEIWPCC's Massachusetts preparation guide, October 2026, gives lengths
// and pass marks. Topic allocations and three-hour timers are study settings.
const municipal = [
  "Collection and headworks", "Biological treatment", "Solids handling",
  "Pumps, equipment and hydraulics", "Laboratory and disinfection",
  "Safety and compliance", "Nutrients and filtration", "Industrial pretreatment",
];
function massachusetts(grade: string, passPercent: number, counts: number[]): TreatmentMockProfile {
  const combined = grade.endsWith("C");
  return {
    key: "us-ww-ma-treatment", grade, label: (combined ? "Combined" : "Municipal") + " Grade " + grade,
    questions: grade === "1" || grade === "2" ? 50 : 100, passPercent, durationMinutes: 180,
    topics: counts.map((count, index) => ({ area: municipal[index], count })),
  };
}

// MDE Wastewater 5A Certification Exam Study Guide, sections 1–24.
// COMAR 26.06.01.10C sets 69.5%. Three hours is the practice timer.
const marylandOutline: [string, number][] = [
  ["Chemical Addition", 1], ["Collecting Samples", 2], ["Disinfection", 6], ["Disinfection - Math", 2],
  ["Electrical Equipment", 1], ["Evaluating Equipment - Math", 2], ["Evaluating Equipment", 3],
  ["Evaluating Waste Stream", 3], ["Interpreting Laboratory Analysis", 5], ["Operating Equipment", 4],
  ["Performing Laboratory Analysis", 1], ["Performing Laboratory Analysis Math", 1],
  ["Performing Maintenance", 10], ["Performing Maintenance Math", 2], ["Phosphorus Removal", 2],
  ["Preliminary Treatment", 2], ["Primary Treatment", 3], ["Safety Procedures", 6],
  ["Secondary Treatment", 26], ["Secondary Treatment - Math", 7], ["Sludge Thickening", 1],
  ["Solids Handling", 12], ["Solids Handling - Math", 1], ["Tertiary Treatment", 22],
];

const profiles: TreatmentMockProfile[] = [
  massachusetts("1", 66, [9, 10, 6, 9, 9, 7]),
  massachusetts("2", 66, [7, 11, 6, 10, 10, 6]),
  massachusetts("3", 65, [13, 19, 9, 19, 22, 12, 6]),
  massachusetts("4", 65, [12, 19, 10, 19, 23, 12, 5]),
  massachusetts("5C", 65, [8, 16, 8, 15, 16, 11, 8, 18]),
  massachusetts("6C", 70, [7, 16, 8, 14, 16, 11, 8, 20]),
  {
    key: "us-ww-md-treatment", grade: "5A", label: "Class 5A", questions: 125, passPercent: 69.5,
    durationMinutes: 180, topics: marylandOutline.map(([area, count]) => ({ area, count })),
  },
];

export function treatmentMockProfiles(key: string): readonly TreatmentMockProfile[] {
  return profiles.filter(profile => profile.key === key);
}

export function treatmentMockProfile(key: string, grade?: string | null) {
  return profiles.find(profile => profile.key === key && profile.grade === grade);
}

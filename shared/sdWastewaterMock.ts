// DANR's Operator Certification Summary, questions 5–7 and 18. The subject
// allocations are Echelon practice choices, not an official ABC blueprint.
export const sdMockVersion = "sd-ww-2026-12-v1";
export const sdExamGuide = "https://danr.sd.gov/OfficeOfWater/OperatorCert/PDF/OpCert%20Summary.pdf";
export type SDMockProfile = {
  key: string;
  grade: string;
  label: string;
  questions: 50 | 110;
  unscored: 0 | 10;
  passPercent: 70;
  durationMinutes: 180;
  topics: readonly { unit: string; area: string; count: number }[];
};

const treatment = "us-ww-sd-treatment";
const collection = "us-ww-sd-collection";

const plant = [
  ["inlet", "Preliminary and primary treatment"], ["biological", "Biological treatment"],
  ["control", "Secondary settling and process control"], ["nutrients", "Nutrients and polishing"],
  ["residuals", "Solids handling"], ["hydraulics", "Plant hydraulics"],
  ["monitoring", "Sampling and laboratory work"], ["disinfection", "Disinfection and discharge"],
  ["equipment", "Equipment and maintenance"], ["stewardship", "Safety and compliance"],
] as const;
const sewer = [
  ["conveyance", "Connections and conveyance"], ["gravity", "Gravity sewers"],
  ["wetweather", "Wet weather flow"], ["lift", "Lift stations"],
  ["pumping", "Pumping and force mains"], ["inspection", "Inspection"],
  ["cleaning", "Cleaning"], ["rehabilitation", "Repair and rehabilitation"],
  ["safety", "Safety"], ["management", "Collection system management"],
] as const;
const pond = [
  ["biology", "Pond biology and seasonal changes"], ["hydraulics", "Water balance, loading and detention"],
  ["structures", "Dikes, liners and water controls"], ["monitoring", "Pond sampling and discharge"],
  ["operations", "Maintenance and safety"],
] as const;

// Keep both ungraded links useful for mixed-class practice. Every class has
// its own form, with more complex operational decisions at the upper levels.
function standard(key: string, grade: string, counts: number[]): SDMockProfile {
  const chapters = key === treatment ? plant : sewer;
  return {
    key, grade, label: grade === "all" ? "All classes · Full practice" : "Class " + grade,
    questions: 110, unscored: 10, passPercent: 70, durationMinutes: 180,
    topics: chapters.map(([unit, area], i) => ({ unit, area, count: counts[i] })),
  };
}
const profiles: SDMockProfile[] = [
  standard(treatment, "all", Array(10).fill(10)),
  standard(treatment, "I",   [11, 10, 9, 8, 9, 10, 10, 11, 11, 11]),
  standard(treatment, "II",  [10, 11, 10, 9, 10, 10, 10, 10, 11, 9]),
  standard(treatment, "III", [9, 11, 11, 11, 10, 9, 11, 10, 9, 9]),
  standard(treatment, "IV",  [8, 10, 11, 11, 11, 9, 11, 9, 9, 11]),
  {
    key: treatment, grade: "SP", label: "Class I · Stabilization Pond",
    questions: 50, unscored: 0, passPercent: 70, durationMinutes: 180,
    topics: pond.map(([unit, area]) => ({ unit, area, count: 10 })),
  },
  standard(collection, "all", Array(10).fill(10)),
  standard(collection, "I",   [11, 11, 9, 10, 9, 11, 11, 9, 11, 8]),
  standard(collection, "II",  [10, 10, 10, 11, 10, 10, 10, 9, 11, 9]),
  standard(collection, "III", [9, 10, 11, 11, 11, 10, 9, 10, 10, 9]),
  standard(collection, "IV",  [8, 9, 11, 10, 11, 10, 8, 11, 11, 11]),
];
export function sdMockProfiles(key: string) {
  return profiles.filter(profile => profile.key === key);
}
export function sdMockProfile(key: string, grade?: string | null) {
  return profiles.find(profile => profile.key === key && profile.grade === grade);
}
// The original all-scored 100-question issuer stays accessible to old tabs.
export function sdGeneral(key: string, grade?: string | null) {
  return (key === treatment || key === collection) && grade === "general";
}

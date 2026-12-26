// PA DEP Operator Certification Program Handbook, Appendix A, pp. 52–55,
// 59–60 and 86–89. These are handbook-based practice targets. Check the
// current exam notice for changes. Timing belongs to the entire sitting.
export const paSessionMinutes = 240;
export const paSessionLimit = 8;

// The remaining eight Part I questions come from the session-only safety
// and certification pools. These practice weights also gate bank releases.
export const paWastewaterBankTargets = {
  "Treatment fundamentals": 14,
  "Disinfection and chlorination": 11,
  "Solids handling and disposal": 9,
  "Chemical feed systems": 4,
  "Pumps, hydraulics and maintenance": 7,
  "Flow measurement": 4,
  "Laboratory and administration": 6,
  "General chemistry for wastewater": 3,
  "Basic math": 16,
} as const;

export const paCourses = [
  "pa-water-treatment", "pa-class-e-water-distribution",
  "pa-wastewater-treatment-part1-general", "pa-wastewater-collection-e4",
] as const;
export type PaCourse = (typeof paCourses)[number];
export const isPaCourse = (key: string): key is PaCourse => paCourses.some(course => course === key);

export const paTests = ["water", "filtration", "distribution", "wastewater", "collection"] as const;
export type PaTest = (typeof paTests)[number];
export const paForms = {
  water: { course: paCourses[0], name: "Drinking water · Part I general", count: 34, minimum: 20 },
  filtration: { course: paCourses[0], name: "Conventional filtration · Subclass 1", count: 53, minimum: 31 },
  distribution: { course: paCourses[1], name: "Water distribution · Class E", count: 49, minimum: 30 },
  wastewater: { course: paCourses[2], name: "Wastewater · Part I general", count: 82, minimum: 54 },
  collection: { course: paCourses[3], name: "Wastewater collection · E4", count: 78, minimum: 50 },
} as const satisfies Record<PaTest, { course: PaCourse; name: string; count: number; minimum: number }>;

export function paTestsFor(course: PaCourse) {
  return paTests.filter(test => paForms[test].course === course);
}

/** Pennsylvania original practice banks. No official exam weighting or commercial grant. */
export const PENNSYLVANIA_BANKS = [
  { courseKey: "pa-class-e-water-distribution", label: "Pennsylvania Class E Water Distribution", track: "water-distribution", count: 500, conceptualCount: 380 },
  { courseKey: "pa-wastewater-collection-e4", label: "Pennsylvania Wastewater Collection (Class E, Subclass 4)", track: "wastewater-collection", count: 250, conceptualCount: 178 },
] as const;
export type PennsylvaniaCourseKey = typeof PENNSYLVANIA_BANKS[number]["courseKey"];
export function pennsylvaniaBank(key: string) { return PENNSYLVANIA_BANKS.find(bank => bank.courseKey === key); }
/** Echelon practice-session settings, NOT Pennsylvania exam length, time or passing requirements. */
export const PA_PRACTICE_MOCK = { count: 100, duration: 3 * 60 * 60, passThreshold: 0.7 } as const;

/** Independent state practice packages; registration is not a commercial grant. */
export const US_STATE_PRACTICE_BANKS = [
  ...PENNSYLVANIA_BANKS.map(bank => ({ ...bank, stateCode: "PA", stateName: "Pennsylvania" } as const)),
  { courseKey: "fl-water-distribution-l3", label: "Florida Water Distribution Level 3", track: "water-distribution", count: 150, conceptualCount: 114, stateCode: "FL", stateName: "Florida" },
  { courseKey: "ca-wastewater-collection-csm1", label: "California Collection System Maintenance Grade 1", track: "wastewater-collection", count: 295, conceptualCount: 250, stateCode: "CA", stateName: "California" },
  { courseKey: "ca-water-distribution-d1", label: "California Water Distribution Grade D1", track: "water-distribution", count: 250, conceptualCount: 180, stateCode: "CA", stateName: "California" },
  { courseKey: "ca-water-treatment-t1", label: "California Water Treatment Grade T1", track: "water-treatment", count: 280, conceptualCount: 208, stateCode: "CA", stateName: "California" },
  { courseKey: "fl-water-treatment-c", label: "Florida Drinking Water Treatment Class C", track: "water-treatment", count: 150, conceptualCount: 114, stateCode: "FL", stateName: "Florida" },
  { courseKey: "nm-cs1-wastewater-collection", label: "New Mexico Wastewater Collection Level 1 (CS1)", track: "wastewater-collection", count: 250, conceptualCount: 195, stateCode: "NM", stateName: "New Mexico" },
  { courseKey: "pa-wastewater-treatment-part1-general", label: "Pennsylvania Wastewater Treatment: Part I General", track: "wastewater-treatment", count: 122, conceptualCount: 93, stateCode: "PA", stateName: "Pennsylvania" },
  { courseKey: "tx-wastewater-d", label: "Texas Wastewater Treatment Class D", track: "wastewater-treatment", count: 400, conceptualCount: 309, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-wastewater-treatment-c", label: "Texas Wastewater Treatment Class C", track: "wastewater-treatment", count: 402, conceptualCount: 284, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-wastewater-b", label: "Texas Wastewater Treatment Class B", track: "wastewater-treatment", count: 302, conceptualCount: 227, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-wastewater-a", label: "Texas Wastewater Treatment Class A", track: "wastewater-treatment", count: 302, conceptualCount: 227, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-water-c", label: "Texas Public Water System Operator Class C", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-water-b", label: "Texas Public Water System Operator Class B", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-water-a", label: "Texas Public Water System Operator Class A", track: "water-treatment", count: 271, conceptualCount: 196, stateCode: "TX", stateName: "Texas" },
  { courseKey: "ut-water-distribution-d1", label: "Utah Water Distribution Grade I (D1)", track: "water-distribution", count: 250, conceptualCount: 174, stateCode: "UT", stateName: "Utah" },
  { courseKey: "la-water-distribution", label: "Louisiana Water Distribution Classes 1-4", track: "water-distribution", count: 250, conceptualCount: 175, stateCode: "LA", stateName: "Louisiana" },
  { courseKey: "de-wastewater-treatment", label: "Delaware Wastewater Operator Levels I-II", track: "wastewater-treatment", count: 250, conceptualCount: 175, stateCode: "DE", stateName: "Delaware" },
  { courseKey: "ky-water-treatment-surface", label: "Kentucky Surface Water Treatment Classes I-III", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "KY", stateName: "Kentucky" },
  { courseKey: "ky-water-treatment-groundwater", label: "Kentucky Groundwater Treatment Classes I-III", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "KY", stateName: "Kentucky" },
  { courseKey: "ne-water-operator-grade-iv", label: "Nebraska Water Operator Grade IV", track: "water-distribution", count: 250, conceptualCount: 175, stateCode: "NE", stateName: "Nebraska" },
  { courseKey: "nd-water-distribution", label: "North Dakota Water Distribution Grades IA-II", track: "water-distribution", count: 250, conceptualCount: 175, stateCode: "ND", stateName: "North Dakota" },
  { courseKey: "nm-water-distribution-ds1", label: "New Mexico Water Distribution Level 1 (DS1)", track: "water-distribution", count: 250, conceptualCount: 196, stateCode: "NM", stateName: "New Mexico" },
  { courseKey: "wi-wastewater-general", label: "Wisconsin Wastewater-General Exam", track: "wastewater-treatment", count: 250, conceptualCount: 185, stateCode: "WI", stateName: "Wisconsin" },
  { courseKey: "newea-collection-grade-1", label: "NEWEA Collection Systems Grade I (New Hampshire)", track: "wastewater-collection", count: 250, conceptualCount: 192, stateCode: "NH", stateName: "New Hampshire" },
  { courseKey: "tx-water-c-distribution", label: "Texas Class C Water Distribution Operator", track: "water-distribution", count: 250, conceptualCount: 175, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-water-c-groundwater", label: "Texas Class C Groundwater Operator", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-water-c-surface", label: "Texas Class C Surface Water Operator", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-water-b-distribution", label: "Texas Class B Water Distribution Operator", track: "water-distribution", count: 250, conceptualCount: 175, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-water-b-groundwater", label: "Texas Class B Groundwater Operator", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-water-b-surface", label: "Texas Class B Surface Water Operator", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-wastewater-collection-i", label: "Texas Wastewater Collection System Operator, Class I", track: "wastewater-collection", count: 250, conceptualCount: 190, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-wastewater-collection-ii", label: "Texas Wastewater Collection System Operator, Class II", track: "wastewater-collection", count: 250, conceptualCount: 190, stateCode: "TX", stateName: "Texas" },
  { courseKey: "tx-wastewater-collection-iii", label: "Texas Wastewater Collection System Operator, Class III", track: "wastewater-collection", count: 250, conceptualCount: 190, stateCode: "TX", stateName: "Texas" },
  { courseKey: "pa-water-treatment", label: "Pennsylvania Drinking Water Treatment (Part I + Conventional Filtration)", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "PA", stateName: "Pennsylvania" },
  { courseKey: "ca-wastewater-treatment", label: "California Wastewater Treatment Operator, Grades II-III", track: "wastewater-treatment", count: 250, conceptualCount: 175, stateCode: "CA", stateName: "California" },
  { courseKey: "wi-water-treatment", label: "Wisconsin Surface Water Treatment Operator (Subclass S)", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "WI", stateName: "Wisconsin" },
  { courseKey: "wi-water-distribution", label: "Wisconsin Water Distribution Operator (Subclass D)", track: "water-distribution", count: 250, conceptualCount: 175, stateCode: "WI", stateName: "Wisconsin" },
  { courseKey: "ut-water-treatment", label: "Utah Water Treatment Operator, Grades I-IV", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "UT", stateName: "Utah" },
  { courseKey: "ky-water-distribution", label: "Kentucky Water Distribution Operator, Classes I-III", track: "water-distribution", count: 250, conceptualCount: 175, stateCode: "KY", stateName: "Kentucky" },
  { courseKey: "de-water-treatment", label: "Delaware Water Treatment Operator (base license + treatment endorsements)", track: "water-treatment", count: 250, conceptualCount: 177, stateCode: "DE", stateName: "Delaware" },
  { courseKey: "de-water-distribution", label: "Delaware Water Distribution Operator (base license + distribution endorsement)", track: "water-distribution", count: 250, conceptualCount: 185, stateCode: "DE", stateName: "Delaware" },
  { courseKey: "ne-water-treatment", label: "Nebraska Water Treatment Operator", track: "water-treatment", count: 250, conceptualCount: 175, stateCode: "NE", stateName: "Nebraska" },
  { courseKey: "nm-water-treatment", label: "New Mexico Water Supply Operator", track: "water-treatment", count: 250, conceptualCount: 190, stateCode: "NM", stateName: "New Mexico" },
  { courseKey: "nm-wastewater-treatment", label: "New Mexico Public Wastewater Facility Operator", track: "wastewater-treatment", count: 250, conceptualCount: 186, stateCode: "NM", stateName: "New Mexico" },
  { courseKey: "fl-wastewater-treatment", label: "Florida Domestic Wastewater Treatment Plant Operator (Class A-D)", track: "wastewater-treatment", count: 250, conceptualCount: 183, stateCode: "FL", stateName: "Florida" },
  { courseKey: "ne-wastewater-treatment", label: "Nebraska Wastewater Treatment Facility Operator", track: "wastewater-treatment", count: 250, conceptualCount: 187, stateCode: "NE", stateName: "Nebraska" },
  { courseKey: "wi-wastewater-ss-basic", label: "Wisconsin Wastewater Subclass SS: Sanitary Sewer Collection System", track: "wastewater-collection", count: 250, conceptualCount: 175, stateCode: "WI", stateName: "Wisconsin" },
  { courseKey: "ky-wastewater-treatment", label: "Kentucky Wastewater Treatment Plant Operator, Classes I-IV", track: "wastewater-treatment", count: 250, conceptualCount: 184, stateCode: "KY", stateName: "Kentucky" },
  { courseKey: "ky-wastewater-collection", label: "Kentucky Wastewater Collection System Operator, Classes I-IV", track: "wastewater-collection", count: 250, conceptualCount: 206, stateCode: "KY", stateName: "Kentucky" },
  { courseKey: "ut-wastewater-treatment", label: "Utah Wastewater Treatment Operator, Grades I-IV", track: "wastewater-treatment", count: 250, conceptualCount: 185, stateCode: "UT", stateName: "Utah" },
  { courseKey: "ut-wastewater-collection", label: "Utah Wastewater Collection System Operator, Grades I-IV", track: "wastewater-collection", count: 250, conceptualCount: 206, stateCode: "UT", stateName: "Utah" },
] as const;
export type StatePracticeCourseKey = typeof US_STATE_PRACTICE_BANKS[number]["courseKey"];
export function statePracticeBank(key: string) { return US_STATE_PRACTICE_BANKS.find(bank => bank.courseKey === key); }

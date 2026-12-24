// Illinois EPA, Wastewater Operator Certification Guide, pages 15–17.
// The published table is approximate and can vary by version.
export const illinoisGuide = "https://epa.illinois.gov/content/dam/soi/en/web/epa/topics/water-quality/wastewater-operator-certification/documents/wastewater-operator-certification-guide-11012024.pdf#page=16";
export const illinoisGrades = ["IL-4", "IL-3", "IL-2", "IL-1"] as const;
export type IllinoisGrade = typeof illinoisGrades[number];
export const illinoisGuideTopics = {
  "Activated Sludge": [4, 10, 15, 18],
  "Chemical Addition": [0, 1, 3, 2],
  "Collection Systems": [5, 5, 3, 3],
  "Digesters": [3, 5, 8, 8],
  "Disinfection": [7, 3, 5, 5],
  "Electrical": [2, 2, 3, 2],
  "Flow Measurement": [2, 2, 4, 2],
  "General Information": [12, 6, 3, 3],
  "Imhoff Tanks": [1, 2, 1, 1],
  "Intermittent Sand Filters": [3, 0, 0, 0],
  "Laboratory": [5, 5, 5, 5],
  "Lagoons": [15, 5, 3, 2],
  "Maintenance": [4, 3, 1, 1],
  "Management": [2, 2, 3, 5],
  "Mathematics": [10, 10, 10, 10],
  "Motors": [2, 2, 2, 2],
  "Preliminary Treatment": [2, 2, 2, 2],
  "Primary Treatment": [2, 4, 2, 2],
  "Pumps and Pumping": [2, 4, 4, 4],
  "RBCs (rotating biological contactors)": [1, 1, 1, 1],
  "Recordkeeping": [2, 2, 2, 3],
  "Rule and Regulations": [1, 2, 2, 2],
  "Safety and Health": [5, 5, 5, 5],
  "Secondary Clarifiers": [1, 1, 2, 2],
  "Sludge Drying Beds": [2, 2, 2, 2],
  "Sludge Handling": [2, 2, 4, 4],
  "Tertiary Treatment": [0, 0, 2, 2],
  "Trickling Filters": [5, 13, 3, 2],
} as const;

export function illinoisTargets(grade: IllinoisGrade) {
  const column = illinoisGrades.indexOf(grade);
  const counts = Object.entries(illinoisGuideTopics).map(([key, values]) => [key, values[column]] as const);
  const targets: Record<string, number> = Object.fromEntries(counts);
  // The reference totals 102, 101, 100, 100. Preserve every technical
  // category and all ten calculations. Adjust only general information.
  if (grade === "IL-4") targets["General Information"] -= 2;
  if (grade === "IL-3") targets["General Information"] -= 1;
  return targets;
}

// Voluntary New England collection certification. Never use this as a course
// key or as evidence for a state license or a standardized WPI class.
const states = new Set(["CT", "MA", "ME", "NH", "RI", "VT"]);
export const neweaGrades = ["I", "II", "III", "IV"] as const;
export type NeweaGrade = typeof neweaGrades[number];

export function hasNeweaPractice(state: string | undefined, stream: string | undefined) {
  return stream === "wastewater-collection" && !!state && states.has(state);
}

export function neweaGrade(value: string | null) {
  return neweaGrades.find(grade => grade === value);
}

export function neweaHref(state: string, grade: NeweaGrade = "I") {
  return `/us/courses?state=${state}&stream=wastewater-collection&grade=${grade}#newea-practice`;
}

import type { NeweaGrade } from "@shared/neweaStudyGrade";
export { hasNeweaPractice, neweaGrade, neweaGrades, type NeweaGrade } from "@shared/neweaStudyGrade";

export function neweaHref(state: string, grade: NeweaGrade = "I") {
  return `/us/courses?state=${state}&stream=wastewater-collection&grade=${grade}#newea-practice`;
}

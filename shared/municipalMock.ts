// Public settings for the existing state-specific mock routes. Written grades
// use their own signed, self-assessed sessions and cannot enter the MCQ engine.
export const ncGrades = ["A-Surface", "B-Surface", "C-Surface", "A-Well", "B-Well", "C-Well", "D-Well"] as const;
export const municipalGrades = ["D", "I-SP", "C", ...ncGrades] as const;
export type MunicipalGrade = typeof municipalGrades[number];
export type GradeChoice = MunicipalGrade | "A" | "B";
type Choice = { grade: GradeChoice; label: string; description: string } & (
  { written: true } | { written?: false; count: number; hours: number }
);
export type MunicipalProfile = {
  code: string; state: string; standard: string; choices: readonly Choice[];
};
const general = "General practice · 100 questions";
const profiles = new Map<string, MunicipalProfile>([
  ["fl-wastewater-treatment", {
    code: "FL", state: "Florida", standard: "Classes A, B and C",
    choices: [{ grade: "D", label: "Class D", count: 50, hours: 2,
      description: "Practise disinfection, equipment operation, safety and Florida rules for domestic wastewater treatment." }],
  }],
  ["in-wastewater-treatment", {
    code: "IN", state: "Indiana", standard: "Classes I–IV",
    choices: [{ grade: "I-SP", label: "Class I-SP", count: 50, hours: 3,
      description: "Practise stabilization pond operations, sampling, maintenance, safety and calculations for the municipal I-SP exam." }],
  }],
  ["mi-wastewater-treatment", {
    code: "MI", state: "Michigan", standard: general,
    choices: [
      ...(["D", "C"] as const).map(grade => ({
        grade, label: "Class " + grade, count: 75, hours: 5,
        description: "Questions 1–50 earn one point each. Questions 51–75 earn two each. Aim for 70 of 100 points.",
      })),
      ...(["B", "A"] as const).map(grade => ({
        grade, written: true as const, label: "Class " + grade + " · Written",
        description: "Complete two timed parts. Check your work against the model answers and award points with the rubric.",
      })),
    ],
  }],
  ["nc-water-treatment", {
    code: "NC", state: "North Carolina", standard: general,
    choices: ncGrades.map(grade => ({
      grade, label: grade.replace("-", " · "), count: grade.startsWith("A-") ? 70 : 45, hours: 3,
      description: "Follow the NC DEQ " + grade + " outline with " + (grade.startsWith("A-") ? 15 : 10)
        + " calculation questions. The 70% target is for practice.",
    })),
  }],
]);

export function municipalMock(courseKey: string) {
  return profiles.get(courseKey);
}

export function michiganPoints(courseKey: string, grade?: string) {
  return courseKey === "mi-wastewater-treatment" && (grade === "C" || grade === "D");
}

export function michiganQuestionPoints(index: number) {
  return index < 50 ? 1 : 2;
}

export function municipalSelection(courseKey: string, query: URLSearchParams) {
  const profile = municipalMock(courseKey);
  if (!profile || !query.has("grade")) return;
  const selection = profile.choices.find(choice => choice.grade === query.get("grade"));
  if (query.getAll("grade").length !== 1 || !selection
      || query.has("province") || query.getAll("state").length > 1
      || (query.has("state") && query.get("state") !== profile.code)
      || query.getAll("country").length > 1 || (query.has("country") && query.get("country") !== "US")) {
    return "invalid";
  }
  return selection.grade;
}

// Public settings for the existing state-specific mock routes. Written grades
// use their own signed, self-assessed sessions and cannot enter the MCQ engine.
export const ncGrades = ["A-Surface", "B-Surface", "C-Surface", "A-Well", "B-Well", "C-Well", "D-Well"] as const;
export const ohioGrades = ["OH-A", "OH-I", "OH-II", "OH-III"] as const;
export const indianaGrades = ["IN-I", "IN-II", "IN-III", "IN-IV"] as const;
export const municipalGrades = ["D", "I-SP", "C", "I", "II", "III", "IV", "V", "WS3", ...ncGrades, ...ohioGrades, ...indianaGrades] as const;
export type MunicipalGrade = typeof municipalGrades[number];
export type GradeChoice = MunicipalGrade | "A" | "B";
type Choice = { grade: GradeChoice; label: string; description: string } & (
  { written: true } | { written?: false; count: number; scoredCount?: number; hours: number }
);
export type MunicipalProfile = {
  code: string; state: string; standard: string; standardDescription?: string; choices: readonly Choice[];
};
const general = "General practice · 100 questions";
// California State Water Board WWTP examination information, Grades I–V.
// Math is a separate gate. Grade IV needs at least 15 of 30 points,
// which takes eight whole two-point answers. Grade I needs 94.5 of 135.
const california = {
  I: { count: 80, hours: 2.5, statements: 45, points: 135, minimum: 94.5, mathPoints: 4, mathCount: 10, mathMinimum: 5 },
  II: { count: 90, hours: 2.5, statements: 50, points: 150, minimum: 105, mathPoints: 4, mathCount: 10, mathMinimum: 5 },
  III: { count: 61, hours: 3.5, statements: 25, points: 97, minimum: 68, mathPoints: 2, mathCount: 10, mathMinimum: 5 },
  IV: { count: 64, hours: 4, statements: 0, points: 128, minimum: 90, mathPoints: 2, mathCount: 15, mathMinimum: 8 },
  V: { count: 70, hours: 4, statements: 0, points: 140, minimum: 98, mathPoints: 2, mathCount: 16, mathMinimum: 8 },
} as const;
export function californiaRule(courseKey: string, grade?: string) {
  if (courseKey === "ca-wastewater-treatment" && (grade === "II" || grade === "III")) return california[grade];
  if ((grade === "I" || grade === "IV" || grade === "V") && courseKey === "ca-wastewater-treatment-" + grade.toLowerCase())
    return california[grade];
}

/** Signed position is authoritative even if the learner submits answers in another order. */
export function mockItemPoints(courseKey: string, grade: string | undefined, index: number) {
  const rule = californiaRule(courseKey, grade);
  if (rule) return index < rule.statements ? 1 : index >= rule.count - rule.mathCount ? rule.mathPoints : 2;
  return michiganPoints(courseKey, grade) ? michiganQuestionPoints(index) : 1;
}

// Direct Ohio EPA exams. The PSI handbook lists the two small-system
// forms separately. Class IV is a different assessment and has no MCQ choice.
function ohioProfile(subject: string, treatment: boolean): MunicipalProfile {
  return {
    code: "OH", state: "Ohio", standard: general,
    choices: ohioGrades.filter(grade => treatment || grade === "OH-I" || grade === "OH-II").map(grade => {
      const small = grade === "OH-A";
      return {
        grade, label: subject + " Class " + grade.slice(3),
        count: small ? 50 : 110, scoredCount: small ? 50 : 100, hours: small ? 2 : 3,
        description: (small ? "Small systems · 50 scored questions in two hours." : "100 scored and 10 unscored questions in three hours.")
          + " This follows the Ohio EPA exam length. Echelon sets the practice topics and 70% target.",
      };
    }),
  };
}

function dedicatedCalifornia(grade: "I" | "IV" | "V"): [string, MunicipalProfile] {
  const rule = california[grade];
  const sections = grade === "I" ? "45 true or false, 25 multiple choice"
    : "25 multiple choice, " + (rule.count - 25 - rule.mathCount) + " case-based multiple choice";
  return ["ca-wastewater-treatment-" + grade.toLowerCase(), {
    code: "CA", state: "California", standard: "General practice · " + rule.count + " questions",
    standardDescription: "All questions are multiple choice and carry equal weight. Choose Grade " + grade + " for the separate math requirement.",
    choices: [{
      grade, label: "Grade " + grade + " · Scored with math requirement", count: rule.count, hours: rule.hours,
      description: sections + " and " + rule.mathCount + " math problems. You need " + rule.minimum + " of " + rule.points
        + " points overall and at least " + rule.mathMinimum + " correct math answers.",
    }],
  }];
}

const profiles = new Map<string, MunicipalProfile>([
  dedicatedCalifornia("I"), dedicatedCalifornia("IV"), dedicatedCalifornia("V"),
  ["oh-water-treatment", ohioProfile("Water Supply", true)],
  ["oh-water-distribution", ohioProfile("Water Distribution", false)],
  ["oh-wastewater-treatment", ohioProfile("Water Reclamation", true)],
  ["oh-wastewater-collection", ohioProfile("Wastewater Collection", false)],
  ["ca-wastewater-treatment", {
    code: "CA", state: "California", standard: general,
    choices: (["II", "III"] as const).map(grade => {
      const rule = california[grade];
      const middle = grade === "II" ? "30 multiple choice" : "20 multiple choice, 6 case-based multiple choice";
      return { grade, label: "Grade " + grade, count: rule.count, hours: rule.hours,
        description: `${rule.statements} true or false, ${middle} and 10 math problems. You need ${rule.minimum} of ${rule.points} points overall and at least 5 correct math answers.` };
    }),
  }],
  ["nm-water-treatment", {
    code: "NM", state: "New Mexico", standard: general,
    choices: [{ grade: "WS3", label: "Water Supply 3 (WS3)", count: 120, hours: 3,
      description: "Practise water supply operations, treatment and calculations. Aim for 84 of 120. The topic mix and three-hour timer are practice settings." }],
  }],
  ["fl-wastewater-treatment", {
    code: "FL", state: "Florida", standard: "Classes A, B and C",
    choices: [{ grade: "D", label: "Class D", count: 50, hours: 2,
      description: "Practise disinfection, equipment operation, safety and Florida rules for domestic wastewater treatment." }],
  }],
  ["in-wastewater-treatment", {
    code: "IN", state: "Indiana", standard: general,
    choices: [{ grade: "I-SP", label: "Class I-SP", count: 50, hours: 3,
      description: "Practise stabilization pond operations, sampling, maintenance, safety and calculations for the municipal I-SP exam." },
      ...indianaGrades.map(grade => ({
        grade, label: "Class " + grade.slice(3), count: 100, hours: 3,
        description: "100 questions including 10 calculations. Aim for 70 correct in three hours. " +
          (grade === "IN-I" ? "Review reporting, activated sludge and other municipal operations."
            : grade === "IN-II" ? "Includes industrial pretreatment and advanced treatment."
              : "Classes III and IV follow the same IDEM topic outline and have separate practice attempts."),
      })),
    ],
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

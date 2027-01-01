import { texasCourses } from "./texasPractice";
import { illinoisGrades } from "./illinoisMock";
import { TEXAS_ELECTRICIAN, TEXAS_ELECTRICIAN_PART_KEYS, TEXAS_ELECTRICIAN_PARTS } from "./texasElectricianBlueprint";
import { californiaOral, utahTreatmentGrades, utahTreatmentTargets } from "./dedicatedWater";

// Public settings for the existing state-specific mock routes. Oral and written
// exams use separate signed sessions and cannot enter the MCQ engine.
export const ncGrades = ["A-Surface", "B-Surface", "C-Surface", "A-Well", "B-Well", "C-Well", "D-Well"] as const;
export const ohioGrades = ["OH-A", "OH-I", "OH-II", "OH-III"] as const;
export const indianaGrades = ["IN-I", "IN-II", "IN-III", "IN-IV"] as const;
export const vermontGrades = ["VT-I", "VT-II", "VT-III", "VT-IV"] as const;
export const municipalGrades = ["D", "I-SP", "C", "I", "II", "III", "IV", "V", "WS3", ...ncGrades, ...ohioGrades, ...indianaGrades, ...utahTreatmentGrades, ...illinoisGrades, ...vermontGrades, "TX-MIX", "TX-NEC", "TX-CALC"] as const;
export type MunicipalGrade = typeof municipalGrades[number];
export type GradeChoice = MunicipalGrade | "A" | "B" | "T5";
type Choice = { label: string; description: string } & (
  // The existing written flag routes self-assessment outside the scored engine.
  { written: true; oral?: false; grade: "A" | "B" }
  | { written: true; oral: true; grade: "T5"; count: number; hours: number }
  | { grade: MunicipalGrade; written?: false; oral?: false; count: number; scoredCount?: number; hours: number }
);
export type MunicipalProfile = {
  code: string; state: string; standard: string; standardDescription?: string; choices: readonly Choice[];
  /** The course has no general form. Every mock is one of the choices. */
  choiceRequired?: true;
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

// Only new combined Class T forms carry this range in the signed draw.
// Older single-subject forms still report raw correct answers out of 50.
export const technicianReserve = (id: number) => id >= 83001 && id <= 83999;
export function technicianPoints(key: string, ids: readonly number[]) {
  return (key === "ok-water-distribution" || key === "ok-wastewater-collection")
    && ids.length === 50 && ids.some(technicianReserve);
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
  // PSI gives the exam in two parts, each with its own clock and its own pass mark.
  [TEXAS_ELECTRICIAN.courseKey, {
    code: "TX", state: "Texas", standard: "Choose a part", choiceRequired: true,
    choices: TEXAS_ELECTRICIAN_PART_KEYS.map(key => {
      const part = TEXAS_ELECTRICIAN_PARTS[key];
      return { grade: part.grade, label: part.name, count: part.questions, scoredCount: part.scored, hours: part.minutes / 60,
        description: `${part.questions} questions in ${part.minutes} minutes. ${part.scored} of them are scored, and you need ${TEXAS_ELECTRICIAN.passMarkPercent}%.` };
    }),
  }],
  dedicatedCalifornia("I"), dedicatedCalifornia("IV"), dedicatedCalifornia("V"),
  ["ca-water-treatment-t5", {
    code: "CA", state: "California", standard: "General practice · 100 multiple-choice questions",
    standardDescription: "Choose the oral rehearsal to practice the six questions under the State Water Board’s 30-minute time limit. This multiple-choice option is for general study.",
    choices: [{ ...californiaOral, written: true, oral: true, label: "T5 · Oral rehearsal",
      description: "Answer two regulatory questions, two on management and emergencies, and two on operations. Speak aloud and check your answers after the rehearsal." }],
  }],
  ["ut-water-treatment", {
    code: "UT", state: "Utah", standard: general,
    choices: utahTreatmentGrades.map(grade => {
      const outline = utahTreatmentTargets[grade];
      return { grade, label: "Treatment " + grade.slice(3), count: 100, hours: 3,
        description: "Aim for 70 correct in three hours. The Utah DDW outline includes " + outline.Math
          + " math, " + outline.Pumps + " pump and " + outline["Safety and security"]
          + " safety and security questions. All four grades share practice material." };
    }),
  }],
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
  ["vt-wastewater-collection", {
    code: "VT", state: "Vermont", standard: general,
    choices: vermontGrades.map(grade => ({
      grade, label: "Voluntary NEWEA Grade " + grade.slice(3), count: 100, hours: 3,
      description: "Practise the voluntary NEWEA collection topic mix. Aim for 70 of 100. The three-hour timer is for practice." +
        (grade === "VT-III" ? " The five published weights total 99%. Echelon adds one practice item." : ""),
    })),
  }],
  ["il-wastewater-treatment", {
    code: "IL", state: "Illinois", standard: general,
    choices: illinoisGrades.map((grade, i) => ({
      grade, label: "Class " + grade.slice(3), count: 100, hours: 3,
      description: ["Lagoons and pond calculations.", "Fixed film and intermediate math.",
        "Activated sludge and solids calculations.", "Advanced process control and complex calculations."][i] +
        " Aim for 70 of 100 in three hours. Includes 10 math questions. Illinois EPA topic counts vary by exam." +
        (i < 2 ? " The guide totals " + (102 - i) + ". Echelon uses " + (2 - i) + " fewer general information " +
          (i === 0 ? "questions." : "question.") : ""),
    })),
  }],
  ["de-wastewater-treatment", {
    code: "DE", state: "Delaware", standard: "Mixed Levels I and II",
    standardDescription: "Includes multiple choice and true or false. Choose a level to focus your practice. Delaware tests each level separately.",
    choices: (["I", "II"] as const).map(grade => ({
      grade, label: "Level " + grade, count: 100, hours: 3,
      description: (grade === "I" ? "Focus on equipment, sampling, safety and routine operation. "
        : "Focus on process control, reporting and interpreting plant performance. ") +
        "Delaware requires 75%. Echelon sets the three-hour timer and the mix of 90 multiple-choice and 10 true or false questions.",
    })),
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
        + " calculation questions. DEQ allows three hours and requires at least 70%.",
    })),
  }],
]);

for (const key of texasCourses) {
  const count = key === "us-texas-class-d-water" ? 60 : 100;
  profiles.set(key, {
    code: "TX", state: "Texas", standard: "Single-answer practice · " + count + " questions",
    standardDescription: "Choose one answer per question here. During TCEQ testing, follow any prompts to select multiple answers.",
    choices: [{ grade: "TX-MIX", label: "Include multiple-response questions", count,
      hours: key === "tx-water-a" || key === "tx-wastewater-a" ? 6 : 3,
      description: "Three of the " + count + " questions ask you to select all that apply. Choose the complete set for one point. This practice mix and scoring are Echelon’s. Your exam may differ." }],
  });
}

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

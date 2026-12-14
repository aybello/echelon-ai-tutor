/**
 * Quebec original practice banks (French).
 *
 * Quebec's operator certificates are issued by the ministère du Travail, de
 * l'Emploi et de la Solidarité sociale, not by the bodies behind the Ontario,
 * WPI or US-state exams, and its exams are written in French. These banks
 * therefore live in their own family ("qc-state") and share no question bank
 * with any other family.
 *
 * Registration here is not a commercial grant: the courses are inactive, the
 * items are unreviewed, and nothing is imported or priced.
 */
export const QUEBEC_PRACTICE_BANKS = [
  {
    courseKey: "qc-opa",
    certificate: "OPA",
    bankKey: "qc-opa-aqueduc",
    label: "Préposé à l'aqueduc (OPA)",
    track: "water-distribution",
    count: 250,
    conceptualCount: 175,
  },
  {
    courseKey: "qc-ord",
    certificate: "ORD",
    bankKey: "qc-ord-distribution",
    label: "Réseau de distribution d'eau potable (ORD)",
    track: "water-distribution",
    count: 250,
    conceptualCount: 175,
  },
] as const;

export type QuebecCourseKey = typeof QUEBEC_PRACTICE_BANKS[number]["courseKey"];
export function quebecBank(key: string) {
  return QUEBEC_PRACTICE_BANKS.find(bank => bank.courseKey === key);
}

/**
 * Published facts about the official Quebec qualification exams, from the
 * Ministry's own certificate pages. These describe the REAL exam and are shown
 * to the learner as context; they are not Echelon's practice settings and must
 * never be presented as an Echelon alignment or guarantee.
 */
export const QUEBEC_OFFICIAL_EXAM = {
  "qc-opa": { minQuestions: 25, maxQuestions: 35, durationHours: 3, passMark: 0.6 },
  "qc-ord": { minQuestions: 30, maxQuestions: 40, durationHours: 3, passMark: 0.6 },
} as const satisfies Record<QuebecCourseKey, {
  minQuestions: number; maxQuestions: number; durationHours: number; passMark: number;
}>;

/**
 * Echelon practice-session settings, NOT Quebec exam length, time or passing
 * requirements. Deliberately separate from QUEBEC_OFFICIAL_EXAM so that a
 * change to our practice session can never be read as a change to the exam.
 */
export const QC_PRACTICE_MOCK = { count: 50, duration: 3 * 60 * 60, passThreshold: 0.6 } as const;

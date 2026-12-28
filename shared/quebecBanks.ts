/**
 * Quebec original practice banks (French).
 *
 * Quebec's operator certificates are issued by the ministère de l'Emploi et de la Solidarité sociale, not by the bodies behind the Ontario,
 * WPI or US-state exams, and its exams are written in French. These banks
 * therefore live in their own family ("qc-state") and share no question bank
 * with any other family.
 *
 * Registration here is not a commercial grant. Course activation, visible
 * question inventory and individual checkout are checked separately.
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
  {
    courseKey: "qc-ost",
    certificate: "OST",
    bankKey: "qc-ost-eau-surface",
    label: "Traitement complet d'eau de surface (OST)",
    track: "water-treatment",
    count: 250,
    conceptualCount: 175,
  },
  {
    courseKey: "qc-otufd",
    certificate: "OTUFD",
    bankKey: "qc-otufd-souterraine-filtration",
    label: "Traitement d'eau souterraine avec filtration et réseau de distribution (OTUFD)",
    track: "water-treatment",
    count: 250,
    conceptualCount: 175,
  },
  {
    courseKey: "qc-otund",
    certificate: "OTUND",
    bankKey: "qc-otund-souterraine-sans-filtration",
    label: "Traitement d'eau souterraine sans filtration et réseau de distribution (OTUND)",
    track: "water-treatment",
    count: 250,
    conceptualCount: 175,
  },
  {
    courseKey: "qc-oschv",
    certificate: "OSChV",
    bankKey: "qc-oschv-surface-chlore-uv",
    label: "Traitement d'eau de surface avec désinfection au chlore et par rayonnement UV (OSChV)",
    track: "water-treatment",
    count: 250,
    conceptualCount: 175,
  },
  {
    courseKey: "qc-ouca",
    certificate: "OUCa",
    bankKey: "qc-ouca-captage-souterraine",
    label: "Captage d'eau souterraine sans traitement (OUCa)",
    track: "water-treatment",
    count: 250,
    conceptualCount: 175,
  },
  {
    courseKey: "qc-odci",
    certificate: "ODCi",
    bankKey: "qc-odci-vehicule-citerne",
    label: "Distribution d'eau potable par véhicule-citerne (ODCi)",
    track: "water-distribution",
    count: 250,
    conceptualCount: 175,
  },
  {
    courseKey: "qc-ocare",
    certificate: "OCaRE",
    bankKey: "qc-ocare-captage-reseau-elementaires",
    label: "Captage et réseau élémentaires d'eau potable (OCaRE)",
    track: "water-distribution",
    count: 250,
    conceptualCount: 200,
  },
  {
    courseKey: "qc-ocare-uv",
    certificate: "OCaRE-UV",
    bankKey: "qc-ocare-uv-captage-reseau-elementaires-uv",
    label: "Captage et réseau élémentaires d'eau potable avec traitement UV (OCaRE-UV)",
    track: "water-distribution",
    count: 250,
    conceptualCount: 200,
  },
] as const;

// The original package counts above are pinned to its release manifests.
// Only describe the additional calculations when the visible inventory matches.
export function quebecCalculationCount(courseKey: string, visibleTotal: number | undefined) {
  const bank = quebecBank(courseKey);
  if (!bank || (visibleTotal !== bank.count && visibleTotal !== 2 * bank.count)) return undefined;
  return (bank.count - bank.conceptualCount) * (visibleTotal / bank.count);
}

// Shared foundation, distinct passes. Disclose overlap before a second purchase.
export function quebecPracticeNote(key: string): string | undefined {
  if (key === "qc-ocare" || key === "qc-ocare-uv") {
    return "Les cours OCaRE et OCaRE-UV ont une base commune et partagent une partie des questions. Choisissez OCaRE-UV si votre certificat porte sur le traitement par rayonnement UV. Chaque achat donne accès à un seul cours.";
  }
  return undefined;
}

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
  "qc-ost": { minQuestions: 45, maxQuestions: 55, durationHours: 3, passMark: 0.6 },
  "qc-otufd": { minQuestions: 45, maxQuestions: 55, durationHours: 3, passMark: 0.6 },
  "qc-otund": { minQuestions: 40, maxQuestions: 50, durationHours: 3, passMark: 0.6 },
  "qc-ocare": { minQuestions: 30, maxQuestions: 40, durationHours: 3, passMark: 0.6 },
  "qc-ocare-uv": { minQuestions: 30, maxQuestions: 45, durationHours: 3, passMark: 0.6 },
  // No published format on these three certificate pages as of 2026-12-27.
  "qc-oschv": null,
  "qc-ouca": null,
  "qc-odci": null,
} as const satisfies Record<QuebecCourseKey, null | {
  minQuestions: number; maxQuestions: number; durationHours: number; passMark: number;
}>;

/**
 * Echelon practice-session settings, NOT Quebec exam length, time or passing
 * requirements. Deliberately separate from QUEBEC_OFFICIAL_EXAM so that a
 * change to our practice session can never be read as a change to the exam.
 */
export const QC_PRACTICE_MOCK = { count: 50, duration: 3 * 60 * 60, passThreshold: 0.6 } as const;

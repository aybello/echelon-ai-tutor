import {
  ELECTRICIAN_309A_BLUEPRINT_VERSION,
  ELECTRICIAN_309A_PROGRAM_KEY,
} from "./certificationPrograms";

/**
 * Ontario 309A Electrician — Construction & Maintenance
 * Red Seal Construction Electrician exam blueprint.
 *
 * IMPORTANT (Aug 2026): Red Seal currently labels a newer Construction Electrician
 * RSOS as "exams under development". The CURRENT Red Seal exams are still based on
 * the previous RSOS. This file intentionally follows the official CURRENT-exam
 * weighting page, not the newer in-development standard.
 *
 * Primary sources:
 * - https://red-seal.ca/eng/trades/const-elect.shtml
 * - https://red-seal.ca/eng/trades/constelectric/previous/exam-weightings.shtml
 * - https://red-seal.ca/eng/trades/constelectric/exam-information.shtml
 * - https://red-seal.ca/eng/resources/exam-prep-guide.shtml
 * - https://www.skilledtradesontario.ca/trade-information/electrician-construction-and-maintenance/
 */

export const ELECTRICIAN_309A = {
  programKey: ELECTRICIAN_309A_PROGRAM_KEY,
  blueprintVersion: ELECTRICIAN_309A_BLUEPRINT_VERSION,
  courseKey: "electrician-309a",
  bankKey: "electrician-309a",
  credentialCode: "309A",
  ontarioTradeName: "Electrician — Construction & Maintenance",
  redSealTradeName: "Construction Electrician",
  jurisdiction: "Ontario",
  redSeal: true,
  examQuestions: 100,
  examDurationMinutes: 240,
  passMarkPercent: 70,
  standardStatus: "current-exam-previous-rsos" as const,
  sourceCheckedAt: "2027-01-01",
} as const;

/** Red Seal page that prints the number of exam questions for each task. */
export const ELECTRICIAN_309A_TASK_COUNT_SOURCE_URL =
  "https://red-seal.ca/eng/trades/constelectric/exam-information.shtml";

export type Electrician309AModuleCode = "A" | "B" | "C" | "D" | "E";

export interface Electrician309ATask {
  code: string;
  title: string;
  /**
   * Questions on the real exam for this task, as published under "Exam
   * Breakdown" on ELECTRICIAN_309A_TASK_COUNT_SOURCE_URL. Use these counts,
   * never a rounded percentage: B-15 is 12% of 28 questions but is printed as 4.
   */
  examQuestions: number;
  /** Percent of the parent Major Work Activity, as published by Red Seal. */
  parentWeightPercent: number;
}

export interface Electrician309AModule {
  code: Electrician309AModuleCode;
  title: string;
  /** Number of questions on the 100-question Red Seal exam. */
  examQuestions: number;
  weightPercent: number;
  tasks: readonly Electrician309ATask[];
}

export const ELECTRICIAN_309A_MODULES: readonly Electrician309AModule[] = [
  {
    code: "A",
    title: "Performs common occupational skills",
    examQuestions: 11,
    weightPercent: 11,
    tasks: [
      { code: "A-1", title: "Performs safety-related functions", examQuestions: 2, parentWeightPercent: 20 },
      { code: "A-2", title: "Uses tools and equipment", examQuestions: 2, parentWeightPercent: 19 },
      { code: "A-3", title: "Organizes work", examQuestions: 2, parentWeightPercent: 19 },
      { code: "A-4", title: "Fabricates and installs support components", examQuestions: 2, parentWeightPercent: 21 },
      { code: "A-5", title: "Commissions and decommissions electrical systems", examQuestions: 2, parentWeightPercent: 16 },
      { code: "A-6", title: "Uses communication and mentoring techniques", examQuestions: 1, parentWeightPercent: 5 },
    ],
  },
  {
    code: "B",
    title: "Installs, services and maintains generating, distribution and service systems",
    examQuestions: 28,
    weightPercent: 28,
    tasks: [
      { code: "B-7", title: "Consumer/supply services and metering equipment", examQuestions: 4, parentWeightPercent: 14 },
      { code: "B-8", title: "Protection devices", examQuestions: 4, parentWeightPercent: 15 },
      { code: "B-9", title: "Power distribution equipment", examQuestions: 4, parentWeightPercent: 15 },
      { code: "B-10", title: "Power conditioning, UPS and surge suppression systems", examQuestions: 2, parentWeightPercent: 8 },
      { code: "B-11", title: "Bonding, grounding and ground-fault systems", examQuestions: 4, parentWeightPercent: 13 },
      { code: "B-12", title: "Power generation and conversion systems", examQuestions: 2, parentWeightPercent: 8 },
      { code: "B-13", title: "Renewable energy generating and storage systems", examQuestions: 2, parentWeightPercent: 8 },
      { code: "B-14", title: "High-voltage systems", examQuestions: 2, parentWeightPercent: 7 },
      { code: "B-15", title: "Transformers", examQuestions: 4, parentWeightPercent: 12 },
    ],
  },
  {
    code: "C",
    title: "Installs, services and maintains wiring systems",
    examQuestions: 30,
    weightPercent: 30,
    tasks: [
      { code: "C-16", title: "Raceways, conductors, cables and enclosures", examQuestions: 9, parentWeightPercent: 30 },
      { code: "C-17", title: "Branch circuitry and devices", examQuestions: 9, parentWeightPercent: 28 },
      { code: "C-18", title: "HVAC systems", examQuestions: 4, parentWeightPercent: 14 },
      { code: "C-19", title: "Electric heating systems", examQuestions: 4, parentWeightPercent: 14 },
      { code: "C-20", title: "Exit and emergency lighting systems", examQuestions: 3, parentWeightPercent: 10 },
      { code: "C-21", title: "Cathodic protection systems", examQuestions: 1, parentWeightPercent: 4 },
    ],
  },
  {
    code: "D",
    title: "Installs, services and maintains motors and control systems",
    examQuestions: 21,
    weightPercent: 21,
    tasks: [
      { code: "D-22", title: "Motor starters and controls", examQuestions: 8, parentWeightPercent: 38 },
      { code: "D-23", title: "Drives", examQuestions: 4, parentWeightPercent: 18 },
      { code: "D-24", title: "Motors", examQuestions: 6, parentWeightPercent: 28 },
      { code: "D-25", title: "Automated control systems", examQuestions: 3, parentWeightPercent: 16 },
    ],
  },
  {
    code: "E",
    title: "Installs, services and maintains signalling and communication systems",
    examQuestions: 10,
    weightPercent: 10,
    tasks: [
      { code: "E-26", title: "Signalling systems", examQuestions: 4, parentWeightPercent: 44 },
      { code: "E-27", title: "Communication systems", examQuestions: 3, parentWeightPercent: 26 },
      { code: "E-28", title: "Integrated control systems", examQuestions: 3, parentWeightPercent: 30 },
    ],
  },
] as const;

export const ELECTRICIAN_309A_MODULE_WEIGHTS: Readonly<Record<Electrician309AModuleCode, number>> =
  Object.fromEntries(ELECTRICIAN_309A_MODULES.map((module) => [module.code, module.weightPercent])) as Record<
    Electrician309AModuleCode,
    number
  >;

/** Exact stored module name, used by practice rows, the mock pool, flashcards and notes. */
export const electrician309aModuleLabel = (module: Pick<Electrician309AModule, "code" | "title">) =>
  `${module.code}. ${module.title}`;

/** Every task with its official question count and the stored name of its module. */
export const ELECTRICIAN_309A_TASKS: readonly (Electrician309ATask & { module: string })[] =
  ELECTRICIAN_309A_MODULES.flatMap((module) =>
    module.tasks.map((task) => ({ ...task, module: electrician309aModuleLabel(module) })));

export const ELECTRICIAN_309A_TASK_COUNTS: Readonly<Record<string, number>> =
  Object.fromEntries(ELECTRICIAN_309A_TASKS.map((task) => [task.code, task.examQuestions]));

/**
 * Practice questions use 1001 to 1500. Numbers 1 to 500 belonged to the retired
 * free bank: answers, bookmarks and cards saved under them stay stored, but must
 * never be read as work on the current questions. Reserved mock questions use
 * their own numbers, so one can never be mistaken for a practice question.
 * Never reuse a number for a different question.
 */
export const ELECTRICIAN_309A_PRACTICE_NUMBERS = { first: 1001, last: 1500 } as const;
export const ELECTRICIAN_309A_MOCK_NUMBERS = { first: 90001, last: 90999 } as const;
/** Three forms' worth of every task. */
export const ELECTRICIAN_309A_MOCK_POOL_SIZE = 300;

/** True only for 309A numbers from the retired bank. */
export const isRetiredElectrician309aQuestion = (courseKey: string, questionNum: number) =>
  (courseKey === "electrician-309a" || courseKey === "electrician-309a-demo")
  && questionNum < ELECTRICIAN_309A_PRACTICE_NUMBERS.first;

export const ELECTRICIAN_309A_SOURCE_URLS = [
  "https://red-seal.ca/eng/trades/const-elect.shtml",
  ELECTRICIAN_309A_TASK_COUNT_SOURCE_URL,
  "https://red-seal.ca/eng/trades/constelectric/previous/exam-weightings.shtml",
  "https://red-seal.ca/eng/resources/exam-prep-guide.shtml",
  "https://www.skilledtradesontario.ca/trade-information/electrician-construction-and-maintenance/",
] as const;

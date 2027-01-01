/**
 * Texas Journeyman Electrician exam, in the two parts PSI gives it for TDLR.
 *
 * Counts, times and the pass mark come from the PSI/TDLR Electrician Candidate
 * Information Bulletin, updated December 1, 2026, pages 8 and 12 to 14. The part
 * lengths include a few unscored questions, which the bulletin does not identify.
 * This file holds facts about the exam and no question text.
 */
export const TEXAS_ELECTRICIAN = {
  courseKey: "tx-journeyman-electrician",
  bankKey: "tx-journeyman-electrician",
  credential: "Texas Journeyman Electrician",
  codeEdition: "2026",
  passMarkPercent: 70,
  sourceUrl: "https://test-takers.psiexams.com/api/content/bulletin/1682",
  sourceCheckedAt: "2027-01-01",
} as const;

export const TEXAS_ELECTRICIAN_PARTS = {
  knowledge: { grade: "TX-NEC", name: "NEC Knowledge", questions: 59, scored: 56, minutes: 130 },
  calculations: { grade: "TX-CALC", name: "Calculations", questions: 26, scored: 24, minutes: 110 },
} as const;
export type TexasElectricianPart = keyof typeof TEXAS_ELECTRICIAN_PARTS;
export const TEXAS_ELECTRICIAN_PART_KEYS = Object.keys(TEXAS_ELECTRICIAN_PARTS) as TexasElectricianPart[];
export type TexasElectricianGrade = (typeof TEXAS_ELECTRICIAN_PARTS)[TexasElectricianPart]["grade"];

export const texasElectricianPartForGrade = (grade?: string | null): TexasElectricianPart | undefined =>
  TEXAS_ELECTRICIAN_PART_KEYS.find(part => TEXAS_ELECTRICIAN_PARTS[part].grade === grade);

export type TexasElectricianAreaCode =
  | "theory" | "services" | "feeders" | "branch" | "wiring" | "equipment" | "motors" | "controls" | "special" | "renewable";

export interface TexasElectricianArea {
  code: TexasElectricianAreaCode;
  /** Stored on every question, card and note, in the words of the official outline. */
  name: string;
  /** Scored questions in each part, as the bulletin prints them. */
  knowledge: number;
  calculations: number;
  /**
   * Echelon puts one unscored question in each of these areas, because the bulletin
   * does not say where they fall. Together they make up each part's full length.
   */
  unscored: Partial<Record<TexasElectricianPart, 1>>;
}

export const TEXAS_ELECTRICIAN_AREAS: readonly TexasElectricianArea[] = [
  { code: "theory", name: "Definitions, theory, plans", knowledge: 3, calculations: 2, unscored: {} },
  { code: "services", name: "Services, service equipment, separately derived systems", knowledge: 6, calculations: 4, unscored: { calculations: 1 } },
  { code: "feeders", name: "Feeders", knowledge: 3, calculations: 3, unscored: {} },
  { code: "branch", name: "Branch circuits and conductors", knowledge: 10, calculations: 4, unscored: { knowledge: 1, calculations: 1 } },
  { code: "wiring", name: "Wiring methods and materials", knowledge: 10, calculations: 2, unscored: { knowledge: 1 } },
  { code: "equipment", name: "Equipment and devices", knowledge: 10, calculations: 2, unscored: { knowledge: 1 } },
  { code: "motors", name: "Motors and generators", knowledge: 5, calculations: 2, unscored: {} },
  { code: "controls", name: "Control devices and disconnecting means", knowledge: 1, calculations: 1, unscored: {} },
  { code: "special", name: "Special occupancies, equipment, conditions", knowledge: 6, calculations: 3, unscored: {} },
  { code: "renewable", name: "Renewable energy", knowledge: 2, calculations: 1, unscored: {} },
];

/** Questions on screen for one area in one part: the scored ones and Echelon's unscored one, if any. */
export const texasElectricianOnScreen = (area: TexasElectricianArea, part: TexasElectricianPart) =>
  area[part] + (area.unscored[part] ?? 0);

/** Area name to questions on screen, for one part. */
export const texasElectricianTargets = (part: TexasElectricianPart): Record<string, number> =>
  Object.fromEntries(TEXAS_ELECTRICIAN_AREAS.map(area => [area.name, texasElectricianOnScreen(area, part)]));

/** Scored questions in both parts together. Used for the topic mix of the practice bank. */
export const TEXAS_ELECTRICIAN_MODULE_TARGETS: Record<string, number> =
  Object.fromEntries(TEXAS_ELECTRICIAN_AREAS.map(area => [area.name, area.knowledge + area.calculations]));

/**
 * Practice questions and reserved mock questions never share a number, so one can
 * never be mistaken for the other. Never reuse a number for a different question.
 */
export const TEXAS_ELECTRICIAN_PRACTICE_NUMBERS = { first: 1001, last: 1500 } as const;
export const TEXAS_ELECTRICIAN_MOCK_NUMBERS = { first: 90001, last: 90999 } as const;
/** Complete mock exams the reserved pool holds before a question has to repeat. */
export const TEXAS_ELECTRICIAN_MOCK_FORMS = 3;
export const TEXAS_ELECTRICIAN_MOCK_POOL_SIZE = TEXAS_ELECTRICIAN_MOCK_FORMS
  * (TEXAS_ELECTRICIAN_PARTS.knowledge.questions + TEXAS_ELECTRICIAN_PARTS.calculations.questions);

/**
 * Private content of the Texas Journeyman Electrician course: 255 questions reserved
 * for mock exams and the written flashcards. Practice questions are ordinary rows of
 * the `questions` table. See privateCourseContent.ts for how the text is stored.
 *
 * Each part of the real exam is its own mock with its own clock and its own 70% mark.
 * A form takes the published number of questions for every area. If an area is short
 * the draw fails: practice questions are never used to fill a gap.
 */
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import release from "../content/tx-journeyman-electrician/release.json";
import { questionAttempts } from "../drizzle/schema";
import {
  TEXAS_ELECTRICIAN, TEXAS_ELECTRICIAN_AREAS, TEXAS_ELECTRICIAN_MOCK_FORMS, TEXAS_ELECTRICIAN_MOCK_NUMBERS,
  TEXAS_ELECTRICIAN_MOCK_POOL_SIZE, TEXAS_ELECTRICIAN_PART_KEYS, texasElectricianOnScreen, type TexasElectricianPart,
} from "../shared/texasElectricianBlueprint";
import type { LearningIdentity } from "./_core/learningIdentity";
import { attemptCourseFilter, attemptIdentityFilter } from "./courseActivityScope";
import type { getDb } from "./db";
import { selectMockQuestions } from "./mockExamSession";
import { privateCourseContent } from "./privateCourseContent";
import { reserve } from "./stateMockReserve";

export const TEXAS_ELECTRICIAN_RELEASE = release;
/** Keep these in step with scripts/tx-journeyman-electrician-release.mjs, which writes the rows. */
export const TEXAS_ELECTRICIAN_STORED = {
  mock: { bankKey: "tx-journeyman-electrician-mock", first: TEXAS_ELECTRICIAN_MOCK_NUMBERS.first },
  cards: { bankKey: "tx-journeyman-electrician-cards", first: 1 },
} as const;
const content = privateCourseContent({ label: "Texas electrician", release, stored: TEXAS_ELECTRICIAN_STORED });
export const openTexasElectricianRows = content.openRows;

const AREA_NAMES = new Set(TEXAS_ELECTRICIAN_AREAS.map(area => area.name));
const text = (max: number) => z.string().max(max).refine(value => value.trim().length > 0 && value.trim() === value, "blank or padded text");
const area = z.string().refine(name => AREA_NAMES.has(name), "unknown area");
const firstIssue = (error: z.ZodError) => `${error.issues[0].path.join(".") || "file"}: ${error.issues[0].message}`;

// ── Mock exams ──────────────────────────────────────────────────────────────

const questionSchema = z.object({
  num: z.number().int().min(TEXAS_ELECTRICIAN_MOCK_NUMBERS.first).max(TEXAS_ELECTRICIAN_MOCK_NUMBERS.last),
  part: z.enum(["knowledge", "calculations"]),
  module: area,
  topic: text(128),
  difficulty: z.enum(["easy", "medium", "hard"]),
  question: text(900),
  options: z.array(text(300)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: text(1200),
  steps: z.array(z.object({ l: text(200), c: text(600) }).strict()).max(12).nullable(),
}).strict().superRefine((question, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: "custom", message });
  if (new Set(question.options.map(option => option.toLowerCase())).size !== 4) fail("repeated option");
  if ((question.part === "calculations") !== !!question.steps?.length) fail("worked steps belong to calculations, and every calculation has them");
});
const poolSchema = z.object({
  version: text(64),
  questions: z.array(questionSchema).length(TEXAS_ELECTRICIAN_MOCK_POOL_SIZE),
  /** Numbers of two questions so alike that one exam must not show both. */
  neverTogether: z.array(z.tuple([z.number().int(), z.number().int()])),
}).strict();

export type TexasElectricianMockQuestion = {
  id: number; part: TexasElectricianPart; module: string; topic: string; difficulty: "easy" | "medium" | "hard";
  question: string; options: string[]; correctIndex: number; explanation: string;
  steps?: { l: string; c: string }[]; isCalc: boolean;
};

/** Reject the whole set unless every question and every area total is right. */
export function parseTexasElectricianMockPool(source: unknown) {
  const parsed = poolSchema.safeParse(source);
  if (!parsed.success) throw new Error(firstIssue(parsed.error));
  const questions = parsed.data.questions.map<TexasElectricianMockQuestion>(({ num, steps, ...row }) => ({
    id: num, ...row, ...(steps?.length && { steps }), isCalc: row.part === "calculations",
  }));
  if (new Set(questions.map(row => row.question.toLowerCase())).size !== questions.length) throw new Error("repeated question");
  for (const part of TEXAS_ELECTRICIAN_PART_KEYS) for (const entry of TEXAS_ELECTRICIAN_AREAS) {
    const found = questions.filter(row => row.part === part && row.module === entry.name).length;
    const expected = texasElectricianOnScreen(entry, part) * TEXAS_ELECTRICIAN_MOCK_FORMS;
    if (found !== expected) throw new Error(`${part} ${entry.code} has ${found} questions, expected ${expected}`);
  }
  const ids = new Set(questions.map(row => row.id));
  if (parsed.data.neverTogether.flat().some(id => !ids.has(id))) throw new Error("a paired question is not in the pool");
  // Also rejects repeated question numbers.
  return { version: parsed.data.version, questions, neverTogether: parsed.data.neverTogether, bank: reserve(questions) };
}
export type TexasElectricianMockPool = ReturnType<typeof parseTexasElectricianMockPool>;

/**
 * One part of the exam. Within each area, questions this learner has met least often
 * come first, so the first three mocks of a part repeat no scored question. An unscored
 * answer is never recorded, so that question can come back. The scored questions
 * are returned first, then the unscored ones, which are chosen at random inside their
 * area so a topic never gives one away.
 */
export function drawTexasElectricianMock(
  pool: Pick<TexasElectricianMockPool, "questions" | "neverTogether">,
  part: TexasElectricianPart,
  timesSeen: ReadonlyMap<number, number> = new Map(),
  random: () => number = Math.random,
): { scored: TexasElectricianMockQuestion[]; unscored: TexasElectricianMockQuestion[] } {
  const scored: TexasElectricianMockQuestion[] = [], unscored: TexasElectricianMockQuestion[] = [];
  const used = new Set<number>();
  const clashes = (id: number) => pool.neverTogether.some(pair => pair.includes(id) && pair.some(other => other !== id && used.has(other)));
  for (const entry of TEXAS_ELECTRICIAN_AREAS) {
    const wanted = texasElectricianOnScreen(entry, part);
    const available = selectMockQuestions(
      pool.questions.filter(row => row.part === part && row.module === entry.name), {}, pool.questions.length, random,
    ).sort((a, b) => (timesSeen.get(a.id) ?? 0) - (timesSeen.get(b.id) ?? 0));
    const chosen: TexasElectricianMockQuestion[] = [];
    for (const question of available) {
      if (chosen.length === wanted) break;
      if (clashes(question.id)) continue;
      used.add(question.id);
      chosen.push(question);
    }
    if (chosen.length < wanted) throw new Error(`Not enough reserved Texas electrician questions for ${part} ${entry.code}`);
    const mixed = selectMockQuestions(chosen, {}, chosen.length, random);
    scored.push(...mixed.slice(0, entry[part]));
    unscored.push(...mixed.slice(entry[part]));
  }
  return { scored, unscored };
}

/** How often this learner answered each reserved question in a submitted mock. */
export async function readTexasElectricianTimesSeen(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  identity: Pick<LearningIdentity, "userId" | "studentEmail">,
): Promise<ReadonlyMap<number, number>> {
  if (!identity.userId && !identity.studentEmail) return new Map();
  try {
    const rows = await db.select({ questionNum: questionAttempts.questionId, times: count() })
      .from(questionAttempts)
      .where(and(
        attemptIdentityFilter(identity.userId, identity.studentEmail),
        attemptCourseFilter(TEXAS_ELECTRICIAN.courseKey),
        eq(questionAttempts.quizMode, "mock"),
      ))
      .groupBy(questionAttempts.questionId);
    return new Map(rows.map(row => [row.questionNum, Number(row.times)]));
  } catch (error) {
    // Fresh questions are a preference. The mock still starts without it.
    console.error("[startMock] Could not read earlier Texas electrician mocks", error);
    return new Map();
  }
}

/** The validated pool, or null while the stored rows are missing, wrong or unreadable. */
export const texasElectricianMockPool = content.source("mock", (questions): TexasElectricianMockPool =>
  parseTexasElectricianMockPool({ version: release.mock.version, neverTogether: release.mock.neverTogether, questions }));

// ── Flashcards ──────────────────────────────────────────────────────────────

const side = z.string().max(1000).refine(value => value.trim().length > 0, "blank card side");
const cardSchema = z.object({
  id: z.string().regex(/^TXE-F-\d{3}$/),
  module: area,
  /** Where to find the rule in the Code book, or the kind of knowledge it tests. */
  section: text(64),
  front: side,
  back: side,
}).strict();
export type TexasElectricianCard = z.infer<typeof cardSchema>;

export function parseTexasElectricianCards(source: unknown): TexasElectricianCard[] {
  const parsed = z.array(cardSchema).min(1).safeParse(source);
  if (!parsed.success) throw new Error(firstIssue(parsed.error));
  if (new Set(parsed.data.map(card => card.id)).size !== parsed.data.length) throw new Error("repeated card id");
  return parsed.data;
}

/** The size of the deck in this release, known without reading the cards. */
export const TEXAS_ELECTRICIAN_CARD_COUNT = release.cards.count;
export const texasElectricianCards = content.source("cards", parseTexasElectricianCards);

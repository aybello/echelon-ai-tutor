/**
 * Reserved mock-exam questions for Ontario 309A.
 *
 * They are stored apart from the `questions` table, so no practice, search or
 * export route can return them, and never committed (see electrician309aPrivate.ts).
 * A form takes the official number of questions for each of the 28 tasks. If any
 * task is short the draw fails: practice questions are never used to fill a gap.
 */
import { and, count, eq } from "drizzle-orm";
import { z } from "zod";
import { questionAttempts } from "../drizzle/schema";
import {
  ELECTRICIAN_309A, ELECTRICIAN_309A_MOCK_NUMBERS, ELECTRICIAN_309A_MOCK_POOL_SIZE, ELECTRICIAN_309A_TASKS,
} from "../shared/electrician309aBlueprint";
import type { LearningIdentity } from "./_core/learningIdentity";
import { attemptCourseFilter, attemptIdentityFilter } from "./courseActivityScope";
import type { getDb } from "./db";
import { ELECTRICIAN_309A_RELEASE, electrician309aPrivateSource } from "./electrician309aPrivate";
import { selectMockQuestions } from "./mockExamSession";
import { reserve } from "./stateMockReserve";

const FORMS_PER_POOL = ELECTRICIAN_309A_MOCK_POOL_SIZE / ELECTRICIAN_309A.examQuestions;
const TASKS = new Map(ELECTRICIAN_309A_TASKS.map(task => [task.code, task]));

const text = (max: number) => z.string().max(max).refine(value => value.trim().length > 0 && value.trim() === value, "blank or padded text");
const questionSchema = z.object({
  num: z.number().int().min(ELECTRICIAN_309A_MOCK_NUMBERS.first).max(ELECTRICIAN_309A_MOCK_NUMBERS.last),
  task: z.string().refine(code => TASKS.has(code), "unknown task"),
  subtask: z.string(),
  module: z.string(),
  topic: text(128),
  difficulty: z.enum(["easy", "medium", "hard"]),
  question: text(600),
  options: z.array(text(300)).length(4),
  correctIndex: z.number().int().min(0).max(3),
  explanation: text(800),
  steps: z.array(z.object({ l: text(200), c: text(600) }).strict()).max(12).nullable(),
  isCalc: z.boolean(),
  diagramId: z.string().regex(/^E(?:0[1-9]|1\d|2[0-2])$/).nullable(),
}).strict().superRefine((question, ctx) => {
  const fail = (message: string) => ctx.addIssue({ code: "custom", message });
  if (TASKS.get(question.task)?.module !== question.module) fail("module does not match the task");
  if (!new RegExp(`^${question.task}\\.\\d{2}$`).test(question.subtask)) fail("sub-task does not match the task");
  if (new Set(question.options.map(option => option.toLowerCase())).size !== 4) fail("repeated option");
  if (question.isCalc && !question.steps?.length) fail("calculation without worked steps");
});
const fileSchema = z.object({
  version: text(64),
  questions: z.array(questionSchema).length(ELECTRICIAN_309A_MOCK_POOL_SIZE),
}).strict();

export type Electrician309aMockQuestion = {
  id: number; task: string; module: string; topic: string; difficulty: "easy" | "medium" | "hard";
  question: string; options: string[]; correctIndex: number; explanation: string;
  steps?: { l: string; c: string }[]; isCalc: boolean; diagramId?: string;
};

/** Reject the whole file unless every question and every task total is right. */
export function parseElectrician309aMockPool(source: unknown) {
  const parsed = fileSchema.safeParse(source);
  if (!parsed.success) {
    const { path, message } = parsed.error.issues[0];
    throw new Error(`${path.join(".") || "file"}: ${message}`);
  }
  const questions = parsed.data.questions.map<Electrician309aMockQuestion>(row => ({
    id: row.num, task: row.task, module: row.module, topic: row.topic, difficulty: row.difficulty,
    question: row.question, options: row.options, correctIndex: row.correctIndex, explanation: row.explanation,
    ...(row.steps?.length && { steps: row.steps }),
    isCalc: row.isCalc,
    ...(row.diagramId && { diagramId: row.diagramId }),
  }));
  if (new Set(questions.map(row => row.question.toLowerCase())).size !== questions.length) throw new Error("repeated question");
  for (const task of ELECTRICIAN_309A_TASKS) {
    const found = questions.filter(row => row.task === task.code).length;
    const expected = task.examQuestions * FORMS_PER_POOL;
    if (found !== expected) throw new Error(`task ${task.code} has ${found} questions, expected ${expected}`);
  }
  // Also rejects repeated question numbers.
  return { version: parsed.data.version, questions, bank: reserve(questions) };
}
export type Electrician309aMockPool = ReturnType<typeof parseElectrician309aMockPool>;

/**
 * One complete form. Within each task, questions this learner has met least
 * often in earlier submitted mocks come first, so the first three mocks repeat nothing.
 */
export function drawElectrician309aMock(
  questions: readonly Electrician309aMockQuestion[],
  timesSeen: ReadonlyMap<number, number> = new Map(),
  random: () => number = Math.random,
): Electrician309aMockQuestion[] {
  const form = ELECTRICIAN_309A_TASKS.flatMap(task => {
    const available = selectMockQuestions(questions.filter(row => row.task === task.code), {}, questions.length, random);
    if (available.length < task.examQuestions) throw new Error(`Not enough reserved 309A questions for task ${task.code}`);
    return available
      .sort((a, b) => (timesSeen.get(a.id) ?? 0) - (timesSeen.get(b.id) ?? 0))
      .slice(0, task.examQuestions);
  });
  return selectMockQuestions(form, {}, form.length, random);
}

/** How often this learner answered each reserved question in a submitted mock. */
export async function readElectrician309aTimesSeen(
  db: NonNullable<Awaited<ReturnType<typeof getDb>>>,
  identity: Pick<LearningIdentity, "userId" | "studentEmail">,
): Promise<ReadonlyMap<number, number>> {
  if (!identity.userId && !identity.studentEmail) return new Map();
  try {
    const rows = await db.select({ questionNum: questionAttempts.questionId, times: count() })
      .from(questionAttempts)
      .where(and(
        attemptIdentityFilter(identity.userId, identity.studentEmail),
        attemptCourseFilter(ELECTRICIAN_309A.courseKey),
        eq(questionAttempts.quizMode, "mock"),
      ))
      .groupBy(questionAttempts.questionId);
    return new Map(rows.map(row => [row.questionNum, Number(row.times)]));
  } catch (error) {
    // Fresh questions are a preference. The mock still starts without it.
    console.error("[startMock] Could not read earlier 309A mocks", error);
    return new Map();
  }
}

/**
 * The validated pool, or null while the stored rows are missing, wrong or unreadable.
 * `bank.isCurrent` tells whether an issued question still matches the pool, which
 * answer review and the tutor require before they open it.
 */
export const electrician309aMockPool = electrician309aPrivateSource("mock", (questions): Electrician309aMockPool =>
  parseElectrician309aMockPool({ version: ELECTRICIAN_309A_RELEASE.mock.version, questions }));

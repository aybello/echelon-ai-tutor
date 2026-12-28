import { createSignedMock, invalidChoice } from './signedMock';
import { TRPCError } from '@trpc/server';
import { z } from 'zod';
import bankJson from './private/machinist429aBank.json';
import lessonsJson from './private/machinist429aLessons.json';
import {
  MACHINIST_PRACTICE_VERSION, machinistPracticeDifficulty, machinistCalculationIds,
} from './private/machinist429aPractice';

export const VERSION = '429a-2026-12-v1';
const AREAS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as const;
const PRACTICE = 115;
const MOCK = 135;
const FOUR_HOURS = 4 * 60 * 60;
const PASS_PERCENT = 70;

// This describes the sources and exam actually served by this authority. Do not
// initialize it from the suite declaration that the publication gate checks.
export const MACHINIST_SUITE_METADATA = {
  key: 'machinist-429a', version: VERSION, authority: 'machinistCourse',
  sources: { practice: '429a.practice', mock: '429a.reserved', lessons: '429a.lessons', cards: '429a.study-cards' },
  exam: { questions: MOCK, poolSize: MOCK, durationMinutes: FOUR_HOURS / 60, passPercent: PASS_PERCENT, pool: 'reserved' },
} as const;

const text = z.string().trim().min(1);
const area = z.preprocess(s => typeof s === 'string'
  ? /^(?:area\s+)?([A-H])(?:$|[\s:.)–—-])/i.exec(s.trim())?.[1]?.toUpperCase() : s, z.enum(AREAS));
const rowSchema = z.object({
  id: text, area, pool: z.enum(['practice', 'mock']), task: z.number(), topic: text, stem: text,
  options: z.array(text).length(4), key: z.number().int().nonnegative(), explanation: text, steps: z.array(text),
}).refine(q => q.key < q.options.length);
const lessonSchema = z.object({
  area, title: text, objectives: z.array(text).min(1), lesson: z.array(text).min(1), workedExample: text, takeaway: text,
  summary: text.optional(),
  keyFacts: z.array(z.object({ label: text, value: text })).min(1).optional(),
  formulas: z.array(z.object({ name: text, formula: text, note: text.optional() })).min(1).optional(),
  topics: z.array(z.object({ heading: text, points: z.array(text).min(1) })).min(1).optional(),
  table: z.object({ title: text, columns: z.array(z.string()).min(1), rows: z.array(z.array(text)).min(1) }).optional(),
  mistakes: z.array(text).min(1).optional(),
});
type Row = z.infer<typeof rowSchema>;

function badContent() {
  return new TRPCError({ code: 'INTERNAL_SERVER_ERROR', message: 'Private course content is unavailable.' });
}
function buildIndex(bankSource: unknown = bankJson, lessonSource: unknown = lessonsJson) {
  const bank = z.array(rowSchema).length(PRACTICE + MOCK).safeParse(bankSource);
  const notes = z.array(lessonSchema).length(AREAS.length).safeParse(lessonSource);
  if (!bank.success || !notes.success) throw badContent();
  const practice = bank.data.filter(q => q.pool === 'practice');
  const mock = bank.data.filter(q => q.pool === 'mock');
  const lessons = AREAS.map(a => {
    const item = notes.data.find(l => l.area === a);
    if (!item || !practice.some(q => q.area === a) || !mock.some(q => q.area === a)) throw badContent();
    return item;
  });
  if (new Set(bank.data.map(q => q.id)).size !== bank.data.length || practice.length !== PRACTICE || mock.length !== MOCK) throw badContent();
  return { practice, mock, lessons, practiceById: new Map(practice.map(q => [q.id, q] as const)) };
}

// Exercise the actual grader's content contract on the supplied publication
// rows, not a cached production index. Joining the pools alone would hide a
// row bound on the wrong side of the split.
export function validateMachinistGradedSources(source: { practice: readonly unknown[]; mock: readonly unknown[]; lessons: unknown }) {
  const labeled = (rows: readonly unknown[], pool: Row['pool']) => rows.every(q =>
    typeof q === 'object' && q !== null && 'pool' in q && q.pool === pool);
  if (!labeled(source.practice, 'practice') || !labeled(source.mock, 'mock')) throw badContent();
  const { practice } = buildIndex([...source.practice, ...source.mock], source.lessons);
  practicePrompts(practice);
}
let index: ReturnType<typeof buildIndex> | undefined;
function data() { return index ??= buildIndex(); }

// Allowlist, not a spread of a bank row. New editorial fields stay server-only.
function prompt(q: Row) {
  return { id: q.id, area: q.area, task: q.task, topic: q.topic, stem: q.stem, options: [...q.options] };
}

// buildIndex has checked ID uniqueness. Equal counts and per-ID lookups
// require an exact match, even when an edition replaces a single question.
const estimates = new Map(Object.entries(machinistPracticeDifficulty));
function practicePrompts(practice: readonly Row[]) {
  if (MACHINIST_PRACTICE_VERSION !== VERSION || estimates.size !== practice.length) throw badContent();
  return practice.map(q => {
    const difficulty = estimates.get(q.id);
    if (!difficulty || !q.id.startsWith(`429A-${q.area}-P`)) throw badContent();
    return { ...prompt(q), difficulty, isCalculation: machinistCalculationIds.has(q.id) };
  });
}

export function catalog(owner: string) {
  const { practice, lessons } = data();
  return { owner, version: VERSION, suite: MACHINIST_SUITE_METADATA, practice: practicePrompts(practice), lessons };
}
function practiceRow(id: string) {
  const q = data().practiceById.get(id);
  if (!q) throw new TRPCError({ code: 'NOT_FOUND', message: 'Practice item not found.' });
  return q;
}
// Server-only detail for one practice item. Never search the reserved pool.
export function readPracticeTutorItem(id: string) {
  const q = practiceRow(id);
  return { ...prompt(q), key: q.key, explanation: q.explanation, steps: [...q.steps] };
}
export function answerPractice(id: string, choice: number) {
  const q = practiceRow(id);
  if (!Number.isInteger(choice) || choice < 0 || choice >= q.options.length) throw invalidChoice();
  return { id: q.id, correct: q.key === choice, key: q.key, explanation: q.explanation, steps: [...q.steps] };
}

export const { answerList, startMock, resumeMock, finishMock, readReview } = createSignedMock({
  version: VERSION, areas: AREAS, questions: MOCK, poolSize: MOCK, seconds: FOUR_HOURS, passPercent: PASS_PERCENT,
  issuer: 'echelon:private:machinist-review', type: 'echelon-429a+jwt', data, prompt,
});

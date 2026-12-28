import { wastewaterPaths, wastewaterPracticeCount, wastewaterVersion } from './wastewaterPaths';
import { z } from 'zod';

// Publication metadata, not a product registry. None of these fields authorize a request.
export const COURSE_SUITE_FEATURES = ['practice', 'mock', 'notes', 'flashcards', 'games', 'tutor'] as const;
export const MAX_SUITE_CARDS = 4096;
export const suiteItemId = z.string().min(1).max(128).refine(s => s.trim() === s && !/[\u0000-\u001f\u007f]/.test(s), 'Invalid stable ID');
const text = z.string().min(1).refine(s => !!s.trim(), 'Blank text');
const ref = z.string().min(1).max(128).regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]*$/);
const count = z.number().int().positive().max(100000);
const schema = z.object({
  key: z.string().max(64).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), version: ref,
  route: z.string().max(256).regex(/^\/[a-z0-9-]+(?:\/[a-z0-9-]+)*$/), displayName: text,
  locale: z.enum(['en', 'fr']), subject: z.enum(['machining', 'water-operations', 'electrical']), tutorIntroduction: text,
  family: z.enum(['signed-split', 'standard']), access: z.object({ authority: ref, label: text }).strict(),
  sources: z.object({ practice: ref, mock: ref, lessons: ref, cards: ref }).strict(),
  sections: z.array(suiteItemId).min(1).max(1024), practiceCount: count,
  exam: z.object({ questions: count, poolSize: count, durationMinutes: z.number().int().positive(), passPercent: z.number().positive().max(100), pool: z.enum(['reserved', 'shared']) }).strict(),
}).strict();
export type CourseSuiteDefinition = z.infer<typeof schema>;
// Shape only. The values in a catalog must come from the bound authority.
export const courseSuiteMetadataSchema = schema.pick({ key: true, version: true, sources: true, exam: true }).extend({ authority: ref });
export type CourseSuiteMetadata = z.infer<typeof courseSuiteMetadataSchema>;

function requireValue(condition: unknown, reason: string): asserts condition {
  if (!condition) throw new Error(`Course suite: ${reason}`);
}
export function defineCourseSuite<T extends CourseSuiteDefinition>(definition: T): Readonly<T> {
  const result = schema.safeParse(definition);
  if (!result.success) throw new Error(`Course suite: invalid ${result.error.issues.map(i => `${i.path.join('.') || 'definition'} (${i.message})`).join('; ')}`);
  const d = result.data;
  requireValue(d.practiceCount + d.exam.poolSize >= 100, 'at least 100 questions are required');
  requireValue(d.exam.questions <= d.exam.poolSize, 'exam length exceeds its source');
  requireValue(d.exam.pool !== 'reserved' || d.sources.practice !== d.sources.mock, 'reserved mock needs a separate source');
  requireValue(new Set(d.sections).size === d.sections.length, 'duplicate section ID');
  requireValue(d.family !== 'signed-split' || !d.sections.includes('all'), 'reserved section ID all (unfiltered practice)');
  for (const child of [d.exam, d.access, d.sources, d.sections]) Object.freeze(child);
  // Parsing cloned the declaration. Preserve literal keys/versions for typed transports.
  return Object.freeze(d) as Readonly<T>;
}
export function createCourseSuiteRegistry(definitions: readonly CourseSuiteDefinition[]) {
  const keys = new Map<string, CourseSuiteDefinition>();
  const routes = new Map<string, CourseSuiteDefinition>();
  for (const input of definitions) {
    const def = defineCourseSuite(input);
    requireValue(!keys.has(def.key), `duplicate key ${def.key}`);
    requireValue(!routes.has(def.route), `duplicate route ${def.route}`);
    keys.set(def.key, def); routes.set(def.route, def);
  }
  function lookup(table: ReadonlyMap<string, CourseSuiteDefinition>, name: string) {
    const def = table.get(name);
    requireValue(def, 'unregistered course or route');
    return def;
  }
  return Object.freeze({ definitions: Object.freeze([...keys.values()]), byKey: (key: string) => lookup(keys, key), byRoute: (route: string) => lookup(routes, route) });
}
export type CourseSuiteRegistry = ReturnType<typeof createCourseSuiteRegistry>;
export const MACHINIST_429A_SUITE = defineCourseSuite({
  key: 'machinist-429a', version: '429a-2026-12-v1' as const, route: '/machinist-429a', displayName: 'Ontario 429A / Red Seal Machinist',
  locale: 'en', subject: 'machining', tutorIntroduction: 'Ask me about the machining concepts or solution steps for this item.',
  family: 'signed-split', access: { authority: 'machinistCourse', label: 'Free course' },
  sources: { practice: '429a.practice', mock: '429a.reserved', lessons: '429a.lessons', cards: '429a.study-cards' },
  sections: [...'ABCDEFGH'], practiceCount: 115,
  exam: { questions: 135, poolSize: 135, durationMinutes: 240, passPercent: 70, pool: 'reserved' },
});
const wastewaterSuites = wastewaterPaths.map(({ key, title, route }) => defineCourseSuite({
  key, version: wastewaterVersion, route, displayName: title, locale: 'en', subject: 'water-operations',
  tutorIntroduction: 'Ask about the operating principle, US units or reasoning behind this question.',
  family: 'signed-split', access: { authority: 'wastewaterCourse', label: 'Independent study' },
  sources: { practice: key + '.practice', mock: key + '.reserved', lessons: key + '.lessons', cards: key + '.cards' },
  sections: Array.from({ length: 11 }, (_, i) => String(i + 1)),
  practiceCount: wastewaterPracticeCount,
  // Echelon study targets, independent of regulatory exam settings.
  exam: { questions: 100, poolSize: 104, durationMinutes: 180, passPercent: 70, pool: 'reserved' },
}));
export const courseSuiteRegistry = createCourseSuiteRegistry([MACHINIST_429A_SUITE, ...wastewaterSuites]);

// `home` is a persisted page ID. Tutor deliberately has no navigable page.
export type SuitePage = 'practice' | 'mock' | 'flashcards' | 'games' | 'home';
export type SuiteTab = { id: SuitePage; title: string; icon: string };
export function courseSuiteTabs(locale: CourseSuiteDefinition['locale']): readonly SuiteTab[] {
  return [
    { id: 'practice', title: locale === 'fr' ? 'Exercices' : 'Practice Quiz', icon: '✏️' },
    { id: 'mock', title: locale === 'fr' ? 'Examen blanc' : 'Mock Exam', icon: '⏱️' },
    { id: 'flashcards', title: locale === 'fr' ? 'Fiches' : 'Flashcards', icon: '🗂️' },
    { id: 'games', title: locale === 'fr' ? 'Jeux' : 'Games', icon: '🎮' },
    { id: 'home', title: 'Notes', icon: '📘' },
  ];
}

export type StudyFact = { label: string; value: string };
export type StudyFormula = { name: string; formula: string; note?: string };
export type StudyTopic = { heading: string; points: readonly string[] };
export type StudyTable = { title: string; columns: readonly string[]; rows: readonly (readonly string[])[] };
/** A section's notes. The optional study fields turn the full lesson text into
 * notes a learner can revise from; a course without them shows the lesson text. */
export type StudyLesson = {
  area: string; title: string; objectives: readonly string[]; lesson: readonly string[]; workedExample: string; takeaway: string;
  summary?: string; keyFacts?: readonly StudyFact[]; formulas?: readonly StudyFormula[]; topics?: readonly StudyTopic[];
  table?: StudyTable; mistakes?: readonly string[];
};
/** Split "Problem. Step 1: ... Step 2: ..." into the problem and its numbered steps. */
export function workedExampleSteps(text: string): { problem: string; steps: string[] } {
  const parts = text.split(/\s*Step \d+:\s*/);
  const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return { problem: parts[0]!.trim(), steps: parts.slice(1).map(s => s.trim()).filter(Boolean).map(sentence) };
}
export type Flashcard = { id: string; area: string; front: string; back: string };
// No answer, selection, explanation, ticket or receipt on the prompt contract.
export type SuitePracticePrompt = SuitePrompt & { difficulty?: "easy" | "medium" | "hard"; isCalculation?: boolean };
export type SuitePrompt = { id: string; area: string; stem: string; options: readonly string[]; topic?: string; task?: string | number };
export type MatchPair = { id: string; area: string; prompt: string; answer: string };
export type MatchRound = { number: number; pairs: MatchPair[] };
export function buildStudyDeck(lessons: readonly StudyLesson[], cards: readonly Flashcard[]): Flashcard[] {
  return lessons.flatMap(lesson => cards.filter(c => c.area === lesson.area).map(({ id, area, front, back }) => ({ id, area, front, back })));
}
export function buildStudyRounds(lessons: readonly StudyLesson[], deck: readonly Flashcard[]): MatchRound[] {
  const groups = lessons.map(l => deck.filter(c => c.area === l.area));
  // Deal one card from each section in lesson order. A balanced eight-section
  // deck retains precisely its old rounds. Smaller/uneven decks need no filler.
  const dealt: Flashcard[] = [];
  const depth = groups.reduce((n, g) => Math.max(n, g.length), 0);
  for (let i = 0; i < depth; i++) for (const group of groups) if (group[i]) dealt.push(group[i]!);
  const width = Math.min(8, Math.max(2, groups.length));
  const rounds: MatchRound[] = [];
  for (let i = 0; i < dealt.length;) {
    const remaining = dealt.length - i;
    const size = remaining === width + 1 ? (width === 2 ? 3 : width - 1) : Math.min(width, remaining);
    rounds.push({ number: rounds.length + 1, pairs: dealt.slice(i, i + size).map(c => ({ id: c.id, area: c.area, prompt: c.front, answer: c.back })) });
    i += size;
  }
  return rounds;
}
const nonblank = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0;
const lines = (a: unknown) => Array.isArray(a) && a.length > 0 && a.every(nonblank);
const normalized = (s: string) => s.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
function checkPool(def: CourseSuiteDefinition, items: readonly SuitePrompt[], label: 'practice' | 'mock') {
  const expected = label === 'practice' ? def.practiceCount : def.exam.poolSize;
  requireValue(Array.isArray(items) && items.length === expected, `${label} source must contain ${expected} prompts`);
  const ids = new Set<string>();
  const areas = new Set(def.sections);
  const represented = new Set<string>();
  for (const q of items) {
    requireValue(q && suiteItemId.safeParse(q.id).success && !ids.has(q.id), `invalid or duplicate ${label} ID`);
    requireValue(areas.has(q.area), `${label} item outside course sections`);
    requireValue(nonblank(q.stem) && Array.isArray(q.options) && q.options.length >= 2 && q.options.every(nonblank), `incomplete ${label} prompt`);
    if (def.family === 'signed-split') requireValue(q.options.length === 4, `signed-split ${label} requires four options per prompt`);
    ids.add(q.id); represented.add(q.area);
  }
  if (label === 'practice') requireValue(represented.size === areas.size, 'section without practice prompts');
  return ids;
}

// Optional study fields may be absent, but present ones must be complete.
function studyFieldsComplete(l: StudyLesson) {
  const list = (a: unknown, ok: (x: any) => boolean) => a === undefined || (Array.isArray(a) && a.length > 0 && a.every(ok));
  const table = l.table;
  return (l.summary === undefined || nonblank(l.summary))
    && list(l.keyFacts, f => f && nonblank(f.label) && nonblank(f.value))
    && list(l.formulas, f => f && nonblank(f.name) && nonblank(f.formula) && (f.note === undefined || nonblank(f.note)))
    && list(l.topics, t => t && nonblank(t.heading) && lines(t.points))
    && list(l.mistakes, nonblank)
    && (table === undefined || (nonblank(table.title) && Array.isArray(table.columns) && table.columns.length > 0
      && Array.isArray(table.rows) && table.rows.length > 0 && table.rows.every(r => Array.isArray(r) && r.length === table.columns.length && r.every(nonblank))));
}
export function prepareCourseStudy(def: CourseSuiteDefinition, practice: readonly SuitePracticePrompt[], lessons: readonly StudyLesson[], cards: readonly Flashcard[]) {
  checkPool(def, practice, 'practice');
  requireValue(Array.isArray(lessons) && lessons.length === def.sections.length, 'missing section lessons');
  const sections = new Set(def.sections), linked = new Set<string>();
  for (const l of lessons) {
    requireValue(l && sections.has(l.area) && !linked.has(l.area), 'duplicate or unlinked lesson');
    requireValue(nonblank(l.title) && lines(l.objectives) && lines(l.lesson) && nonblank(l.workedExample) && nonblank(l.takeaway), `incomplete lesson in ${l.area}`);
    requireValue(studyFieldsComplete(l), `incomplete study notes in ${l.area}`);
    linked.add(l.area);
  }
  requireValue(Array.isArray(cards) && cards.length >= 2 && cards.length <= MAX_SUITE_CARDS, 'a populated authored study deck is required');
  const ids = new Set<string>(), covered = new Set<string>();
  for (const c of cards) {
    requireValue(c && suiteItemId.safeParse(c.id).success && !ids.has(c.id), 'invalid or duplicate card ID');
    requireValue(linked.has(c.area) && nonblank(c.front) && nonblank(c.back), 'blank or unlinked study card');
    ids.add(c.id); covered.add(c.area);
  }
  requireValue(covered.size === linked.size, 'section without study cards');
  const deck = buildStudyDeck(lessons, cards), rounds = buildStudyRounds(lessons, deck);
  requireValue(rounds.length > 0, 'no matching rounds');
  for (const { number, pairs } of rounds) {
    requireValue(pairs.length >= 2 && pairs.length <= 8, `unplayable matching round ${number}`);
    for (const side of ['prompt', 'answer'] as const) requireValue(new Set(pairs.map(p => normalized(p[side]))).size === pairs.length, `ambiguous ${side} in matching round ${number}`);
  }
  return { practice, lessons, deck, rounds };
}
export type PreparedCourseStudy = ReturnType<typeof prepareCourseStudy>;

/** Full-source gate for server/CI callers with the actual mock pool. Never send
 * that pool, a list of reserved IDs, or any private rows to the workspace to validate it. */
export function validateCourseSuiteSources(def: CourseSuiteDefinition, source: { practice: readonly SuitePrompt[]; mock: readonly SuitePrompt[]; lessons: readonly StudyLesson[]; cards: readonly Flashcard[] }) {
  prepareCourseStudy(def, source.practice, source.lessons, source.cards);
  const mock = checkPool(def, source.mock, 'mock');
  const practice = new Set(source.practice.map(q => q.id));
  if (def.exam.pool === 'reserved') for (const id of mock) requireValue(!practice.has(id), 'reserved mock overlaps practice');
  requireValue(new Set([...practice, ...mock]).size >= 100, 'at least 100 distinct questions are required');
}
export function durationLabel(minutes: number) { return minutes % 60 === 0 ? `${minutes / 60} hr` : `${minutes} min`; }

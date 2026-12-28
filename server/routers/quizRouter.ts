import { isSharedUSBank, usStudyRows } from "../usSharedPractice";
import { observePaidCourse } from "../paidCourseActivation";
import { readCourseLearnerProfile, readOverallLearnerActivity } from "../courseLearnerProfile";
import { issueAssessmentActivity } from "../assessmentActivity";
import type { AssessmentActivityIssue } from "../../shared/assessmentActivity";
import { revisionConcepts } from "../../shared/revisionConcepts";
import { bankRevisionConcept, latestMockFilter } from "../revisionPlan";
import { MAX_OPTION_CODE_UNITS, practiceRowEligible, latestPracticeAttemptValue } from "../practiceReviewEligibility";
import { isStateMockReserve } from "../stateMockReserve";
import { practiceOperationHash, savePracticeAttempt } from "../practiceAttemptStore";
import { resolveAttemptAttribution, validateIssuedAttribution } from "../teams/attemptAttribution";
import { practiceIdentity, issuePracticeReceipt, permitsPracticeAttempt, practiceReceiptDetails } from "../practiceQuestionReceipt";
import { normalizeWpiClass4Module, wpiClass4StoredModuleNames, WPI_CLASS4_BANK } from "../mockBlueprint";
/**
 * Quiz Router — Handles question attempt logging and missed questions
 * Powers: Missed Question Quiz, Quick 10 mode, and the Agentic Learning Engine
 */
import { publicProcedure, protectedProcedure, router } from "../_core/trpc";
import { assertLearnerStateAllowed } from "../_core/assessmentOnlySession";
import { TRPCError } from "@trpc/server";
import { bankKeyToExamType, FREE_TRIAL_LIMIT } from "../_core/access";
import { resolveAccessForRequest } from "../_core/accessService";
import { getDb } from "../db";
import { resolveLearningIdentity } from "../_core/learningIdentity";
import { ELECTRICIAN_309A_PROGRAM_KEY } from "../../shared/certificationPrograms";
import { questionAttempts, studentProfiles, questions, certificationQuestions, certificationBankVersions, questionBankMeta, moduleOverviews, bookmarks } from "../../drizzle/schema";
import { and, eq, desc, sql, gte, inArray, notInArray, or, getTableColumns } from "drizzle-orm";
import { z } from "zod";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { HELD_QC_WASTEWATER_KEYS, isHeldQuebecBank } from "../../shared/quebecStudyBanks";
import { quebecWastewaterBank } from "../../shared/quebecWastewater";
import { attemptCourseFilter, attemptIdentityFilter, courseActivityScope } from "../courseActivityScope";
import { usPracticeSolution } from "../usPracticeSolution";
import { learnerVisibleQuestionFilter } from "../questionGovernance";
import { reconcileLearnerBankModules } from "../../shared/learnerBankModules";
import { ontarioWastewaterMockProfile } from "../../shared/ontarioWastewaterMock";
import { reviewedCentralChapters } from "../centralCourseReview";
import { conceptCandidates, reviewedExamRow } from "../practiceRevision";
import { mockSpecification } from "../mockExamSession";
import { waterStudyNotes } from "../usWaterStudyNotes";

export const OIT_PREVIEW_LIMITS = {
  practice: 15,
  flashcards: 50,
  mock: 30,
} as const;

export const OIT_PREVIEW_CALC_MINIMUMS = {
  practice: 2,
  flashcards: 0,
  mock: 4,
} as const;

export type OitPreviewSurface = keyof typeof OIT_PREVIEW_LIMITS;

export function quebecPreviewRows<T extends { module: string; isCalc: string | null }>(rows: T[], surface: OitPreviewSurface = "practice"): T[] {
  const membership = buildPreviewSample(rows, FREE_TRIAL_LIMIT, "practice");
  return surface === "flashcards" ? membership.filter(row => row.isCalc !== "yes") : membership;
}

/**
 * A learner only needs a session-sized working set in the browser. Keeping the
 * response bounded avoids sending an entire paid bank (including every answer
 * and explanation) to one device while retaining enough breadth for a
 * 100-question mock and module filtering.
 */
export const FULL_ACCESS_QUESTION_LIMIT = 200;

export function previewLimitForRequest(input: {
  bankKey: string;
  previewSurface?: OitPreviewSurface;
}): number {
  const course = resolveCourseKey(bankKeyToExamType(input.bankKey));
  if (course?.track !== "oit") return FREE_TRIAL_LIMIT;
  return OIT_PREVIEW_LIMITS[input.previewSurface ?? "practice"];
}

type PreviewQuestionRow = {
  module: string;
  isCalc: string | null;
};

/**
 * The Ontario Water OIT bank retains historical wastewater modules and the
 * approved wastewater expansion mapped to question numbers 1601–1700 by
 * scripts/exam-bank-expansion-release.mjs. Keep those rows for full access,
 * but exclude them from the deliberately labelled Water OIT sales preview.
 */
export function previewRowsForBank<T extends { module: string; questionNum?: number }>(
  rows: T[],
  bankKey: string,
): T[] {
  if (bankKey !== "oit") return rows;
  return rows.filter(row =>
    !/wastewater|sewage|collection system/i.test(row.module) &&
    !(row.questionNum !== undefined && row.questionNum >= 1601 && row.questionNum <= 1700));
}

/**
 * Build a deterministic, module-balanced preview while reserving enough room
 * for calculation questions to demonstrate Echelon's worked-solution support.
 * Flashcards deliberately remain conceptual.
 */
export function buildPreviewSample<T extends PreviewQuestionRow>(
  rows: T[],
  limit: number,
  surface: OitPreviewSurface,
  minimumCalculations = 0,
): T[] {
  const eligible = surface === "flashcards"
    ? rows.filter(row => row.isCalc !== "yes")
    : rows;

  const byModule = new Map<string, T[]>();
  for (const row of eligible) {
    const moduleRows = byModule.get(row.module) ?? [];
    moduleRows.push(row);
    byModule.set(row.module, moduleRows);
  }

  const moduleArrays = Array.from(byModule.values());
  const sampled: T[] = [];
  let rowIndex = 0;
  while (sampled.length < limit && sampled.length < eligible.length) {
    let added = false;
    for (const moduleRows of moduleArrays) {
      if (sampled.length >= limit) break;
      const row = moduleRows[rowIndex];
      if (row) {
        sampled.push(row);
        added = true;
      }
    }
    if (!added) break;
    rowIndex++;
  }

  if (minimumCalculations <= 0 || surface === "flashcards") return sampled;

  const target = Math.min(
    minimumCalculations,
    limit,
    eligible.filter(row => row.isCalc === "yes").length,
  );
  let calculationCount = sampled.filter(row => row.isCalc === "yes").length;
  if (calculationCount >= target) return sampled;

  const selected = new Set(sampled);
  const candidates = eligible.filter(row => row.isCalc === "yes" && !selected.has(row));
  for (const candidate of candidates) {
    if (calculationCount >= target) break;

    const moduleCounts = new Map<string, number>();
    for (const row of sampled) {
      moduleCounts.set(row.module, (moduleCounts.get(row.module) ?? 0) + 1);
    }

    let replaceIndex = -1;
    for (let index = sampled.length - 1; index >= 0; index--) {
      const row = sampled[index];
      if (row.isCalc !== "yes" && (moduleCounts.get(row.module) ?? 0) > 1) {
        replaceIndex = index;
        break;
      }
    }
    if (replaceIndex < 0) {
      replaceIndex = sampled.findLastIndex(row => row.isCalc !== "yes");
    }
    if (replaceIndex < 0) break;

    selected.delete(sampled[replaceIndex]);
    sampled[replaceIndex] = candidate;
    selected.add(candidate);
    calculationCount++;
  }

  return sampled;
}

export function buildFullAccessSample<T extends PreviewQuestionRow>(
  rows: T[],
  limit = FULL_ACCESS_QUESTION_LIMIT,
  random: () => number = Math.random,
): T[] {
  if (rows.length <= limit) return [...rows];

  const shuffled = [...rows];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return buildPreviewSample(shuffled, limit, "practice");
}

/**
 * Columns needed by learner quiz screens. Keep governance-only columns out of
 * this projection so ordinary quiz reads remain compatible during the brief
 * additive 0053 migration window.
 */
export const learnerQuestionColumns = {
  id: questions.id,
  bankKey: questions.bankKey,
  questionNum: questions.questionNum,
  module: questions.module,
  difficulty: questions.difficulty,
  question: questions.question,
  options: questions.options,
  correctIndex: questions.correctIndex,
  explanation: questions.explanation,
  steps: questions.steps,
  tip: questions.tip,
  isCalc: questions.isCalc,
  topic: questions.topic,
  cognitiveLevel: questions.cognitiveLevel,
};



// Match the issued mock snapshot's four nonempty, bounded options without rewriting text.
function readMockOptions(raw: string): string[] | undefined {
  try {
    const options: unknown = JSON.parse(raw);
    return Array.isArray(options) && options.length === 4 &&
      options.every(o => typeof o === "string" && o.length > 0 && o.length <= MAX_OPTION_CODE_UNITS)
      ? options : undefined;
  } catch { return undefined; }
}

/** Parse before sampling, so malformed rows cannot shorten an issued exam. */
export function parseLearnerQuestions(rows: (typeof questions.$inferSelect | Pick<typeof questions.$inferSelect, keyof typeof learnerQuestionColumns>)[]) {
  return rows.flatMap(raw => {
    try {
      const r = reviewedExamRow(raw.bankKey, raw.questionNum, raw);
      const options = readMockOptions(r.options);
      if (!options || r.correctIndex < 0 || r.correctIndex >= options.length) return [];
      return [{ id: r.questionNum, module: r.bankKey === WPI_CLASS4_BANK ? normalizeWpiClass4Module(r.module) : r.module, cognitiveLevel: r.cognitiveLevel, difficulty: r.difficulty, question: r.question,
        options, correctIndex: r.correctIndex,
        ...usPracticeSolution(r.bankKey, r.questionNum, r.explanation, r.steps ? JSON.parse(r.steps) : undefined),
        tip: r.tip ?? undefined, isCalc: r.isCalc === "yes", topic: r.topic ?? undefined }];
    } catch { return []; }
  });
}

// A previous import can reuse an ID. Resolve only the small set of potential
// reclassifications against the current content before applying SQL filters.
async function correctedConcepts(db: NonNullable<Awaited<ReturnType<typeof getDb>>>, bank: string) {
  const ids = conceptCandidates(bank);
  if (!ids.length) return [];
  const rows = await db.select(learnerQuestionColumns).from(questions).where(and(
    eq(questions.bankKey, bank), learnerVisibleQuestionFilter(), eq(questions.isCalc, "yes"),
    inArray(questions.questionNum, [...ids]),
  ));
  return rows.filter(q => reviewedExamRow(bank, q.questionNum, q).isCalc === "no").map(q => q.questionNum);
}

const questionWorkingSetInput = z.object({
  usPractice: z.literal(true).optional(),
  bankKey: z.string().min(1).max(64),
  accessToken: z.string().optional(),
  previewSurface: z.enum(["practice", "flashcards", "mock"]).optional(),
  activityTimed: z.boolean().optional(),
});

/** Exact server-delivered choices; worked solutions are display-only, not learner steps. */
export function practiceActivityItems(delivered: { id: number; question: string; options: string[]; topic?: string; module: string }[]): AssessmentActivityIssue["items"] {
  return delivered.map(question => ({
    id: String(question.id), prompt: question.question, topic: question.topic ?? question.module,
    options: question.options.map((text, index) => ({ id: String(index), text })), steps: [],
  }));
}

// One resolver preserves the exact entitlement, sampling, projection, and receipt
// behavior for the legacy query and allowed interactive POST requests.
async function questionWorkingSet({ input, ctx }: {
  input: z.infer<typeof questionWorkingSetInput>;
  ctx: import("../_core/context").TrpcContext;
}, privilegedInteractiveAccess = false) {
  assertLearnerStateAllowed(ctx);
  const db = await getDb();
  if (!db) {
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
  }
  const { course } = courseActivityScope(input.bankKey, { requireActive: true });
  const examType = course.courseKey;
  const hasAccess = await resolveAccessForRequest(ctx, examType, {
    accessToken: input.accessToken,
    ...(privilegedInteractiveAccess ? { privilegedInteractiveAccess: true } : {}),
  });
  const rows = await db
    .select(learnerQuestionColumns)
    .from(questions)
    .where(and(
      eq(questions.bankKey, course.questionBankKey),
      learnerVisibleQuestionFilter(),
    ))
    .orderBy(questions.questionNum);

  const total = rows.length;
  const previewLimit = previewLimitForRequest(input);
  // For trial users, sample questions across all modules for a representative experience
  // instead of just taking the first N (which would all be from one module).
  let visible;
  if (hasAccess) {
    visible = buildFullAccessSample(usStudyRows(rows, course.questionBankKey, input.usPractice));
  } else {
    const surface = input.previewSurface ?? "practice";
    const minimumCalculations = resolveCourseKey(examType)?.track === "oit"
      ? OIT_PREVIEW_CALC_MINIMUMS[surface]
      : 0;
    const candidates = previewRowsForBank(rows, input.bankKey);
    visible = course.examFamily === "qc-state" ? quebecPreviewRows(candidates, surface) : buildPreviewSample(
      surface === "mock" && ["oit", "oit-ww"].includes(examType)
        ? candidates.filter(row => parseLearnerQuestions([row]).length === 1)
        : candidates,
      previewLimit,
      surface,
      minimumCalculations,
    );
  }

  // Validate within the selected membership; never refill a fixed practice preview.
  const parsed = parseLearnerQuestions(hasAccess ? visible : usStudyRows(visible, course.questionBankKey, input.usPractice));

  const actor = await practiceIdentity(ctx, input.accessToken);
  if (!privilegedInteractiveAccess) void observePaidCourse(actor.context, course.courseKey, hasAccess ? "paid_course_granted" : "paid_course_denied");
  const issuedIdentity = await resolveLearningIdentity(actor.context);
  const attribution = hasAccess ? await resolveAttemptAttribution(issuedIdentity, course.courseKey) : undefined;
  const attemptToken = await issuePracticeReceipt(course.questionBankKey, parsed.map(q => q.id), actor.owner, !hasAccess, attribution);
  // Flashcards, mock metadata and interactive fallback are not practice assessments.
  const activityTracking = !privilegedInteractiveAccess && (input.previewSurface ?? "practice") === "practice"
    ? await issueAssessmentActivity(actor.context, { courseKey: course.courseKey, mode: "practice", timed: input.activityTimed ?? null, items: practiceActivityItems(parsed) }, attribution)
    : { tracking: false as const };
  return { questions: parsed.map(q => ({ ...q, attemptToken, activityTracking })), activityTracking, locked: !hasAccess, total, trialLimit: previewLimit };
}

export const quizRouter = router({
  /**
   * getQuestions — fetch a bounded, module-balanced working set.
   * The total bank size is returned separately; the browser never needs every
   * paid question and answer in one response.
   */
  getQuestions: publicProcedure.input(questionWorkingSetInput).query(opts => questionWorkingSet(opts)),
  // The interactive fallback uses POST so access tokens never enter URLs.
  getInteractiveQuestions: publicProcedure.input(questionWorkingSetInput).mutation(opts => {
    // 309A is served by its beta-controlled route, not the generic question bank.
    if (resolveCourseKey(opts.input.bankKey)?.courseKey === "electrician-309a") {
      throw new TRPCError({ code: "FORBIDDEN", message: "Interactive questions are unavailable for this course." });
    }
    return questionWorkingSet(opts, true);
  }),

  /** Bounded pages from the requested slice, including identity-scoped review. */
  getRandomQuestions: publicProcedure
    .input(z.object({
      usPractice: z.literal(true).optional(),
      bankKey: z.string().min(1).max(64),
      limit: z.number().int().min(1).max(50).default(50),
      // A resume read is a bounded intersection with today's eligible practice pool.
      resumeIds: z.array(z.number().int().positive()).min(1).max(50)
        .refine(ids => new Set(ids).size === ids.length, "Duplicate resume question").optional(),
      excludeIds: z.array(z.number().int().positive()).max(10000).default([]),
      module: z.string().min(1).max(255).optional(),
      topic: z.string().min(1).max(255).optional(),
      calcOnly: z.boolean().default(false),
      difficulty: z.enum(["all", "easy", "medium", "hard"]).default("all"),
      reviewMode: z.enum(["standard", "missed", "bookmarked", "low-confidence"]).default("standard"),
      revision: z.enum(["mock", "fresh"]).optional(),
      skill: z.string().max(24).refine(value => value === "topic" || revisionConcepts.some(c => c.id === value)).optional(),
      accessToken: z.string().optional(),
      activityTimed: z.boolean().optional(),
    }))
    .query(async ({ input, ctx }) => {
      assertLearnerStateAllowed(ctx);
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      const { course, keys } = courseActivityScope(input.bankKey, { requireActive: true });
      const hasAccess = await resolveAccessForRequest(ctx, course.courseKey, { accessToken: input.accessToken });
      void observePaidCourse(ctx, course.courseKey, hasAccess ? "paid_course_granted" : "paid_course_denied");
      const identity = await resolveLearningIdentity(ctx);
      const identified = Boolean(identity.userId || identity.studentEmail);
      if ((input.reviewMode !== "standard" || input.revision) && !identified) {
        throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in to review your saved questions." });
      }
      if ((input.revision === "mock" && input.reviewMode !== "missed") ||
          (input.revision === "fresh" && (!input.topic || input.reviewMode !== "standard"))) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Choose a topic check or a mock review." });
      }
      if (input.resumeIds && (input.reviewMode !== "standard" || input.revision || input.activityTimed || input.resumeIds.length > input.limit)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Resume requires a bounded untimed standard practice session." });
      }
      const filters = [eq(questions.bankKey, course.questionBankKey), learnerVisibleQuestionFilter()];
      // A preview is fixed BEFORE applying filters/exclusions. Paging must never
      // turn the free preview into a way to enumerate the paid bank.
      if (hasAccess && input.usPractice && isSharedUSBank(course.questionBankKey)) {
        // Apply the same membership before counts, topic filters and paging.
        const rows = await db.select(learnerQuestionColumns).from(questions).where(and(...filters));
        const eligible = new Set(usStudyRows(rows, course.questionBankKey, true));
        const omitted = rows.filter(row => !eligible.has(row)).map(row => row.questionNum);
        if (omitted.length) filters.push(notInArray(questions.questionNum, omitted));
      } else if (!hasAccess) {
        const rows = await db.select(learnerQuestionColumns).from(questions)
          .where(and(...filters)).orderBy(questions.questionNum);
        const preview = buildPreviewSample(previewRowsForBank(rows, course.questionBankKey),
          FREE_TRIAL_LIMIT, "practice", course.track === "oit" ? OIT_PREVIEW_CALC_MINIMUMS.practice : 0);
        const sampled = usStudyRows(preview, course.questionBankKey, input.usPractice);
        if (!sampled.length) return { questions: [], locked: true, total: 0, hasMore: false };
        filters.push(inArray(questions.questionNum, sampled.map(q => q.questionNum)));
      }
      if (input.module) filters.push(course.questionBankKey === WPI_CLASS4_BANK
        ? inArray(questions.module, wpiClass4StoredModuleNames(input.module))
        : eq(questions.module, input.module));
      // Canonical topic names are distinct from chapter/module tabs. A null
      // topic falls back to its module, matching diagnostic scoring exactly.
      if (input.topic) filters.push(sql`COALESCE(${questions.topic}, ${questions.module}) = ${input.topic}`);
      if (input.topic && input.skill) filters.push(sql`${bankRevisionConcept()} = ${input.skill}`);
      if (input.calcOnly) {
        filters.push(eq(questions.isCalc, "yes"));
        const concepts = await correctedConcepts(db, course.questionBankKey);
        if (concepts.length) filters.push(notInArray(questions.questionNum, concepts));
      }
      if (input.difficulty !== "all") filters.push(eq(questions.difficulty, input.difficulty));
      let priority = sql`0`;
      if (identified) {
        const reviewIdentity = { userId: identity.userId, email: identity.studentEmail };
        const latestCorrect = latestPracticeAttemptValue(reviewIdentity, course.courseKey, "correct");
        // Prefer unseen or still-missed questions without guessing mastery from
        // a random browser sample. Reviewed questions remain available to repeat.
        priority = sql`CASE WHEN ${latestCorrect} = 'yes' THEN 1 ELSE 0 END`;
        if (input.reviewMode === "missed") filters.push(sql`${latestCorrect} = 'no'`);
        if (input.revision === "mock") filters.push(await latestMockFilter(db, reviewIdentity, course.courseKey));
        if (input.revision === "fresh") filters.push(sql`${latestCorrect} IS NULL`);
        if (input.reviewMode === "low-confidence") filters.push(sql`${latestPracticeAttemptValue(reviewIdentity, course.courseKey, "confidence")} = 'low'`);
        if (input.reviewMode === "bookmarked") filters.push(sql`EXISTS (SELECT 1 FROM ${bookmarks} WHERE ${and(
          or(identity.userId ? eq(bookmarks.userId, identity.userId) : undefined,
            identity.studentEmail ? eq(bookmarks.studentEmail, identity.studentEmail) : undefined),
          inArray(bookmarks.bankKey, keys), eq(bookmarks.questionId, questions.questionNum))})`);
      }
      // Keep the preview pool fixed; only its eligible rows count or occupy a page.
      filters.push(practiceRowEligible());
      const [counts] = await db.select({ total: sql<number>`COUNT(*)` }).from(questions).where(and(...filters));
      if (input.excludeIds.length) filters.push(notInArray(questions.questionNum, input.excludeIds));
      if (input.resumeIds) filters.push(inArray(questions.questionNum, input.resumeIds));
      const selectRows = db.select(learnerQuestionColumns).from(questions).where(and(...filters));
      const rows = input.resumeIds
        ? await selectRows.limit(input.resumeIds.length)
        : await selectRows.orderBy(...(identified ? [priority, sql`RAND()`] : [sql`RAND()`])).limit(input.limit + 1);
      const parsed = parseLearnerQuestions(rows);
      if (input.resumeIds) {
        const order = new Map(input.resumeIds.map((id, index) => [id, index]));
        parsed.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
      }
      const hasMore = input.revision !== "fresh" && parsed.length > input.limit;
      // The lookahead row is not delivered, receipted or activity-tracked.
      parsed.splice(input.limit);
      // Only retire a topic proven absent from the entire learner-visible bank.
      // An empty preview, review, calc, difficulty or exhausted page is not proof:
      // canonical diagnostic topics can differ from the displayed module names.
      const topicUnavailable = Boolean(input.topic && rows.length === 0 && !(await db
        .select({ id: questions.id }).from(questions).where(and(
          eq(questions.bankKey, course.questionBankKey), learnerVisibleQuestionFilter(),
          sql`COALESCE(${questions.topic}, ${questions.module}) = ${input.topic}`,
        )).limit(1)).length);
      const actor = await practiceIdentity(ctx, input.accessToken);
      const issuedIdentity = await resolveLearningIdentity(actor.context);
      const attribution = hasAccess ? await resolveAttemptAttribution(issuedIdentity, course.courseKey) : undefined;
      const attemptToken = await issuePracticeReceipt(course.questionBankKey, parsed.map(q => q.id), actor.owner, !hasAccess, attribution);
      const activityTracking = await issueAssessmentActivity(actor.context, { courseKey: course.courseKey, mode: "practice", timed: input.activityTimed ?? null, items: practiceActivityItems(parsed) }, attribution);
      return { questions: parsed.map(q => ({ ...q, attemptToken, activityTracking })), activityTracking, locked: !hasAccess, total: Number(counts.total), hasMore, topicUnavailable };
    }),

  /**
   * getBankMeta — fetch metadata (modules, moduleTargets, formulaLinks) for a bank.
   */
  getBankMeta: publicProcedure
    .input(z.object({ bankKey: z.string().min(1).max(64) }))
    .query(async ({ input, ctx }) => {
      assertLearnerStateAllowed(ctx);
      if (isHeldQuebecBank(input.bankKey)) return null;
      const db = await getDb();
      if (!db) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      }
      const rows = await db
        .select({ ...getTableColumns(questionBankMeta),
          heldMatch: HELD_QC_WASTEWATER_KEYS.length ? inArray(questionBankMeta.bankKey, [...HELD_QC_WASTEWATER_KEYS]) : sql`false` })
        .from(questionBankMeta)
        .where(eq(questionBankMeta.bankKey, input.bankKey))
        .limit(1);
      if (rows.length === 0) return null;
      const row = rows[0];
      if (row.heldMatch || isHeldQuebecBank(row.bankKey)) return null;
      // Per-field safe parse: a malformed JSON field returns null rather than crashing the whole response.
      let modules: string[] = [];
      try { modules = JSON.parse(row.modules) as string[]; }
      catch (err) { console.error(`[getBankMeta] malformed modules for ${row.bankKey}:`, err); }

      // Do not advertise a module filter that cannot return a learner-visible
      // question. This prevents stale metadata from creating a blank practice
      // screen after a bank import or content repair.
      const storedModuleRows = await db
        .select({ module: questions.module })
        .from(questions)
        .where(and(
          eq(questions.bankKey, row.bankKey),
          learnerVisibleQuestionFilter(),
        ));
      const storedModules = storedModuleRows.map(({ module }) =>
        row.bankKey === WPI_CLASS4_BANK ? normalizeWpiClass4Module(module) : module,
      );
      // The row count is the learner-facing inventory. Bank metadata can lag
      // behind a controlled import or remediation, which would otherwise make
      // course pages understate the questions a learner can actually study.
      const learnerVisibleQuestionCount = storedModuleRows.length;

      let moduleTargets: Record<string, number> | null = null;
      if (row.moduleTargets) {
        try { moduleTargets = JSON.parse(row.moduleTargets) as Record<string, number>; }
        catch (err) { console.error(`[getBankMeta] malformed moduleTargets for ${row.bankKey}:`, err); }
      }

      let formulaLinks: Record<string, string> | null = null;
      if (row.formulaLinks) {
        try { formulaLinks = JSON.parse(row.formulaLinks) as Record<string, string>; }
        catch (err) { console.error(`[getBankMeta] malformed formulaLinks for ${row.bankKey}:`, err); }
      }

      if (row.bankKey === WPI_CLASS4_BANK) {
        modules = [...new Set(modules.map(normalizeWpiClass4Module))];
        if (moduleTargets) {
          const normalized: Record<string, number> = {};
          for (const [module, target] of Object.entries(moduleTargets)) {
            const key = normalizeWpiClass4Module(module);
            normalized[key] = (normalized[key] ?? 0) + target;
          }
          moduleTargets = normalized;
          // Old display-only metadata can contain seven unrelated chapter titles.
          // Practice tabs must use the same topic keys as this bank's mock targets.
          if (Object.keys(normalized).length) modules = Object.keys(normalized);
        }
      }

      modules = reconcileLearnerBankModules(modules, storedModules);
      // Study chapters remain unchanged. The same reviewed area quotas feed the
      // mock gate and server sampler, even if old metadata uses chapter names.
      moduleTargets = ontarioWastewaterMockProfile(row.bankKey)?.targets ?? moduleTargets;
      return {
        bankKey: row.bankKey,
        modules,
        moduleTargets,
        formulaLinks,
        totalQuestions: learnerVisibleQuestionCount,
        /** Issue L: monotonic counter incremented on admin question edits.
         *  Clients compare against their cached value and invalidate on mismatch. */
        contentVersion: row.contentVersion ?? 1,
        blueprintVersion: row.blueprintVersion ?? 1,
        minCalcPerMock: row.minCalcPerMock,
        recallTargetPct: row.recallTargetPct,
      };
    }),

  /**
   * getModuleOverviews — fetch module overview study content for a bank.
   */
  getModuleOverviews: publicProcedure
    .input(z.object({ bankKey: z.string().min(1).max(64) }))
    .query(async ({ input, ctx }) => {
      assertLearnerStateAllowed(ctx);
      if (isHeldQuebecBank(input.bankKey)) return null;
      const db = await getDb();
      if (!db) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });
      }
      const rows = await db
        .select({ ...getTableColumns(moduleOverviews),
          heldMatch: HELD_QC_WASTEWATER_KEYS.length ? inArray(moduleOverviews.bankKey, [...HELD_QC_WASTEWATER_KEYS]) : sql`false` })
        .from(moduleOverviews)
        .where(eq(moduleOverviews.bankKey, input.bankKey))
        .limit(1);
      if (rows.length === 0) return waterStudyNotes(input.bankKey, null);
      if (rows[0].heldMatch || isHeldQuebecBank(rows[0].bankKey)) return null;
      try {
        const book = reviewedCentralChapters(input.bankKey, JSON.parse(rows[0].overviewsJson));
        return waterStudyNotes(input.bankKey, book);
      } catch (err) {
        console.error(`[getModuleOverviews] malformed overviewsJson for ${input.bankKey}:`, err);
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Module overviews data is corrupted" });
      }
    }),

  /**
   * getCourseInventory — returns live question counts for a given courseKey.
   * Used by course landing pages and quiz shells to show accurate counts.
   */
  getCourseInventory: publicProcedure
    .input(z.object({ courseKey: z.string().min(1).max(64) }))
    .query(async ({ input }) => {
      const course = resolveCourseKey(input.courseKey);
      // An unreleased course must not report an inventory count. Doing so
      // would disclose that it exists and imply content is ready.
      if (!course?.isActive) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Course not found." });
      }
      const db = await getDb();
      if (!db) {
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable." });
      }
      const [row] = await db
        .select({
          totalQuestions: sql<number>`COUNT(*)`,
          calculationQuestions: sql<number>`SUM(CASE WHEN ${questions.isCalc} = 'yes' THEN 1 ELSE 0 END)`,
        })
        .from(questions)
        .where(and(
          eq(questions.bankKey, course.questionBankKey),
          learnerVisibleQuestionFilter(),
        ));
      const total = Number(row?.totalQuestions ?? 0);
      const corrections = await correctedConcepts(db, course.questionBankKey);
      const calculations = Math.max(0, Number(row?.calculationQuestions ?? 0) - corrections.length);
      return {
        courseKey: course.courseKey,
        totalQuestions: total,
        conceptualCards: total - calculations,
        calculationQuestions: calculations,
        // OW-1 and OW-2 require an explicit pathway. A single number here
        // would suggest that every candidate sits the same form.
        mockQuestions: quebecWastewaterBank(course.courseKey) ? null : mockSpecification(course.courseKey).count,
      };
    }),

  /**
   * Score only server-issued practice questions. Persist verified learner history
   * under the canonical course; anonymous previews are scored without a write.
   */
  logAttempt: publicProcedure
    .input(
      z.object({
        examType: z.string().min(1).max(64),
        questionId: z.number().int().positive(),
        selectedIndex: z.number().int().min(0).max(3), // client sends selected option index; server scores
        quizMode: z.enum(["standard", "quick10", "missed", "qotd", "mock", "bookmarked", "low-confidence"]).default("standard"),
        guestToken: z.string().max(64).optional(),
        /** Issue Q: client-generated UUID for the quiz session. Nullable for legacy clients. */
        sessionId: z.string().uuid().optional().nullable(),
        /** Stable per-answer UUID; retries must retain the original payload and receipt. */
        operationId: z.string().uuid().optional(),
        /** Confidence self-rating — set by the student after answering. */
        confidence: z.enum(["low", "medium", "high"]).optional().nullable(),
        /** Bookmarked — student can flag a question for later review. */
        bookmarked: z.boolean().optional(),
        /** bankKey — needed to look up the question for server scoring */
        bankKey: z.string().min(1).max(64),
        accessToken: z.string().max(8192).optional(),
        attemptToken: z.string().max(16384).optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      try {
        assertLearnerStateAllowed(ctx);
        const { course } = courseActivityScope(input.bankKey);
        // Mock results have a separate server-issued session and atomic submission.
        if (input.quizMode === "mock") return { success: false };
        const hasAccess = await resolveAccessForRequest(ctx, course.courseKey, { accessToken: input.accessToken });
        const actor = await practiceIdentity(ctx, input.accessToken);
        if (!await permitsPracticeAttempt(input.attemptToken, course.questionBankKey, input.questionId, actor.owner, hasAccess)) {
          return { success: false };
        }
        const db = await getDb();
        if (!db) return { success: false };

        // Learner clients receive questionNum as their question id. Verify it
        // inside the supplied bank so an identical number in another course
        // can never be used for scoring.
        const [questionRow] = course.courseKey === "electrician-309a"
          ? await db.select({ correctIndex: certificationQuestions.correctIndex, topic: certificationQuestions.topic,
              difficulty: certificationQuestions.difficulty, module: certificationQuestions.module })
            .from(certificationQuestions)
            .innerJoin(certificationBankVersions, eq(certificationQuestions.bankVersionId, certificationBankVersions.id))
            .where(and(eq(certificationBankVersions.programKey, ELECTRICIAN_309A_PROGRAM_KEY),
              eq(certificationBankVersions.bankKey, course.questionBankKey),
              eq(certificationBankVersions.releaseChannel, "beta"), eq(certificationBankVersions.active, true),
              eq(certificationBankVersions.commercialEligibility, false), eq(certificationBankVersions.teamEligibility, false),
              eq(certificationQuestions.bankItemNumber, input.questionId),
              eq(certificationQuestions.contentStatus, "beta_approved"), eq(certificationQuestions.publicEligibility, true)))
            .limit(1)
          : await db
          .select({ correctIndex: questions.correctIndex, topic: questions.topic, difficulty: questions.difficulty, module: questions.module })
          .from(questions)
          .where(and(
            eq(questions.bankKey, course.questionBankKey),
            eq(questions.questionNum, input.questionId),
            learnerVisibleQuestionFilter(),
          ))
          .limit(1);

        if (!questionRow) {
          console.warn("[quizRouter.logAttempt] Question not found:", input.questionId);
          return { success: false };
        }

        const correct = input.selectedIndex === questionRow.correctIndex;
        const topic = questionRow.topic ?? questionRow.module ?? course.courseKey;
        const difficulty = questionRow.difficulty ?? null;

        const identity = await resolveLearningIdentity(actor.context);
        const { userId, studentEmail } = identity;
        const receipt = await practiceReceiptDetails(input.attemptToken!);
        const { orgId, organizationMemberId, flexLicenceId } = await validateIssuedAttribution(identity, course.courseKey, receipt.attribution);

        // Guest previews are scored but never become unowned history or mastery.
        if (!userId && !studentEmail) return { success: true, correct };

        return await savePracticeAttempt(db, {
          operationId: input.operationId?.toLowerCase() ?? null,
          operationPayloadHash: input.operationId ? practiceOperationHash(actor.owner, input) : null,
          userId,
          guestToken: null,
          studentEmail,
          examType: course.courseKey,
          topic,
          questionId: input.questionId,
          correct: correct ? "yes" : "no",
          difficulty,
          quizMode: input.quizMode,
          sessionId: input.sessionId ?? null,
          confidence: input.confidence ?? null,
          bookmarked: input.bookmarked ? "yes" : "no",
          selectedIndex: input.selectedIndex,
          bankKey: course.questionBankKey,
          courseKey: course.courseKey,
          orgId,
          organizationMemberId,
          flexLicenceId,
        }, hasAccess && !receipt.preview && !orgId && !flexLicenceId
          ? () => void observePaidCourse(actor.context, course.courseKey, "paid_course_answered")
          : undefined);

      } catch (err) {
        console.error("[quizRouter.logAttempt] Error:", err);
        return { success: false };
      }
    }),
  /**
   * getMissedQuestions — returns question IDs the user has gotten wrong.
   * Used to build the Missed Question Quiz session.
   */
  getMissedQuestions: publicProcedure
    .input(
      z.object({
        examType: z.string().min(1).max(64),
        limit: z.number().int().min(1).max(50).default(20),
        guestToken: z.string().max(64).optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      try {
        assertLearnerStateAllowed(ctx);
        const db = await getDb();
        if (!db) return { questionIds: [], total: 0 };
        const userId = ctx.user?.id ?? null;
        // FIX 12: Also handle OTP/email session users (ctx.studentEmail)
        const studentEmail = ctx.studentEmail ?? null;

        if (!userId && !studentEmail && !input.guestToken) {
          return { questionIds: [], total: 0 };
        }

         // Fetch all attempts for this user/exam, ordered newest first
        // We need to check the MOST RECENT attempt per question:
        // only include a question if the most recent attempt was wrong.
        const allCondition = userId
          ? and(eq(questionAttempts.userId, userId), eq(questionAttempts.examType, input.examType))
          : studentEmail
            ? and(eq(questionAttempts.studentEmail, studentEmail), eq(questionAttempts.examType, input.examType))
            : and(eq(questionAttempts.guestToken, input.guestToken!), eq(questionAttempts.examType, input.examType));
        const allRows = await db
          .select({ questionId: questionAttempts.questionId, correct: questionAttempts.correct })
          .from(questionAttempts)
          .where(allCondition)
          .orderBy(desc(questionAttempts.createdAt))
          .limit(input.limit * 10); // fetch enough to cover all questions
        // For each questionId, keep only the most recent attempt result
        const latestByQuestion = new Map<number, string>(); // questionId → "yes"|"no"
        for (const row of allRows) {
          if (!latestByQuestion.has(row.questionId)) {
            latestByQuestion.set(row.questionId, row.correct);
          }
        }
        // Only include questions where the most recent attempt was wrong
        const uniqueIds: number[] = [];
        for (const [questionId, correct] of Array.from(latestByQuestion.entries())) {
          if (isStateMockReserve(input.examType, questionId)) continue;
          if (correct === "no") {
            uniqueIds.push(questionId);
            if (uniqueIds.length >= input.limit) break;
          }
        }
        return { questionIds: uniqueIds, total: uniqueIds.length };
      } catch (err) {
        console.error("[quizRouter.getMissedQuestions] Error:", err);
        return { questionIds: [], total: 0 };
      }
    }),

  /**
   * getWrongCountForQuestion — returns how many times a user got a specific question wrong.
   * Used to show "You've answered this wrong N times" badge in Missed Quiz mode.
   */
  getWrongCountForQuestion: publicProcedure
    .input(
      z.object({
        examType: z.string().min(1).max(64),
        questionId: z.number().int().positive(),
        guestToken: z.string().max(64).optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      try {
        assertLearnerStateAllowed(ctx);
        const db = await getDb();
        if (!db) return { count: 0 };
        const userId = ctx.user?.id ?? null;
        const studentEmail = ctx.studentEmail ?? null; // PATCH 3: OTP/email session support
        if (!userId && !studentEmail && !input.guestToken) return { count: 0 };

        const condition = userId
          ? and(eq(questionAttempts.userId, userId), eq(questionAttempts.examType, input.examType), eq(questionAttempts.questionId, input.questionId), eq(questionAttempts.correct, "no"))
          : studentEmail
          ? and(eq(questionAttempts.studentEmail, studentEmail), eq(questionAttempts.examType, input.examType), eq(questionAttempts.questionId, input.questionId), eq(questionAttempts.correct, "no"))
          : and(eq(questionAttempts.guestToken, input.guestToken!), eq(questionAttempts.examType, input.examType), eq(questionAttempts.questionId, input.questionId), eq(questionAttempts.correct, "no"));

        const rows = await db
          .select({ id: questionAttempts.id })
          .from(questionAttempts)
          .where(condition);

        return { count: rows.length };
      } catch (err) {
        console.error("[quizRouter.getWrongCountForQuestion] Error:", err);
        return { count: 0 };
      }
    }),

  /**
   * getStudentProfile — returns the student's topic accuracy profile.
   * Used by the AI tutor to inject context into the system prompt.
   */
  getStudentProfile: protectedProcedure
    .input(z.object({ examType: z.string().min(1).max(64) }))
    .query(async ({ input, ctx }) => {
      try {
        assertLearnerStateAllowed(ctx);
        const db = await getDb();
        if (!db) return { topicAccuracy: {} as Record<string, { correct: number; total: number }>, weakTopics: [] as string[], strongTopics: [] as string[], totalAttempts: 0, totalSessions: 0, currentStreak: 0 };
        const identity = { userId: ctx.user.id, email: ctx.user.email ?? null };
        const profile = await readCourseLearnerProfile(db, identity, input.examType);
        const activity = await readOverallLearnerActivity(db, identity);
        return { ...profile, currentStreak: activity.currentStreak, longestStreak: activity.longestStreak };
      } catch (err) {
        console.error("[quizRouter.getStudentProfile] Error:", err);
        return {
          topicAccuracy: {} as Record<string, { correct: number; total: number }>,
          weakTopics: [] as string[],
          strongTopics: [] as string[],
          totalAttempts: 0,
          totalSessions: 0,
        currentStreak: 0,
      };
      }
    }),

  /**
   * getAttemptStats — returns seen and missed question IDs for a given exam type.
   * Used by useQuizSession to seed its usedIds and prioritise missed questions.
   * Works for both authenticated users and guest token users.
   */
  getAttemptStats: publicProcedure
    .input(
      z.object({
        examType: z.string().min(1).max(64),
        guestToken: z.string().max(64).optional(),
      })
    )
    .query(async ({ input, ctx }) => {
      try {
        assertLearnerStateAllowed(ctx);
        const db = await getDb();
        if (!db) return { seenIds: [] as number[], missedIds: [] as number[] };
        const userId = ctx.user?.id ?? null;
        const studentEmail = ctx.studentEmail ?? null; // PATCH 3: OTP/email session support

        if (!userId && !studentEmail && !input.guestToken) {
          return { seenIds: [] as number[], missedIds: [] as number[] };
        }

        // Fetch attempts from the last 30 days
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
        const condition = userId
          ? and(
              eq(questionAttempts.userId, userId),
              eq(questionAttempts.examType, input.examType),
              gte(questionAttempts.createdAt, thirtyDaysAgo)
            )
          : studentEmail
          ? and(
              eq(questionAttempts.studentEmail, studentEmail),
              eq(questionAttempts.examType, input.examType),
              gte(questionAttempts.createdAt, thirtyDaysAgo)
            )
          : and(
              eq(questionAttempts.guestToken, input.guestToken!),
              eq(questionAttempts.examType, input.examType),
              gte(questionAttempts.createdAt, thirtyDaysAgo)
            );

        const rows = await db
          .select({
            questionId: questionAttempts.questionId,
            correct: questionAttempts.correct,
          })
          .from(questionAttempts)
          .where(condition)
          .orderBy(desc(questionAttempts.createdAt))
          .limit(2000);

        // Build per-question stats: count correct attempts
        const correctCountByQ = new Map<number, number>();
        const seenSet = new Set<number>();
        const missedSet = new Set<number>();

        for (const row of rows) {
          seenSet.add(row.questionId);
          if (row.correct === "yes") {
            correctCountByQ.set(row.questionId, (correctCountByQ.get(row.questionId) ?? 0) + 1);
          } else {
            missedSet.add(row.questionId);
          }
        }

        // A question is "mastered" if answered correctly 2+ times in 30 days
        // Remove mastered from missed set
        for (const [qId, count] of Array.from(correctCountByQ.entries())) {
          if (count >= 2) {
            missedSet.delete(qId);
          }
        }

        return {
          seenIds: Array.from(seenSet),
          missedIds: Array.from(missedSet),
        };
      } catch (err) {
        console.error("[quizRouter.getAttemptStats] Error:", err);
        return { seenIds: [] as number[], missedIds: [] as number[] };
      }
    }),
});


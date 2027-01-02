import { usStudyRows } from "../usSharedPractice";
/**
 * Quick 10: a ten-question practice session that starts with one tap.
 *
 *   quick10.start   Picks ten questions for the learner's current course on the server and returns them
 *                   WITHOUT the answer key, explanation, steps or tip.
 *   quick10.answer  Saves the answer through the existing quiz.logAttempt (the one attempt store, so streaks,
 *                   mastery and readiness count it like normal practice). Only after the answer is saved does
 *                   it return the correct answer and the explanation.
 *
 * Access follows the existing rules. A learner who owns the course draws from the whole bank. Anyone else draws
 * only from the free preview questions.
 */
import { and, desc, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { questionAttempts, questions } from "../../drizzle/schema";
import { getAccessibleCoursesForIdentity, resolveAccessForRequest, resolveVerifiedIdentity } from "../_core/accessService";
import { resolveEntitlementsByEmail } from "../_core/access";
import { resolveLearningIdentity } from "../_core/learningIdentity";
import { resolvePrimaryStudyFocus } from "../_core/studyFocus";
import { resolveCourseKey } from "../../shared/courseRegistry";
import { tradeOf, type TradeId } from "../../shared/trades";
import { attemptCourseFilter, attemptIdentityFilter, courseActivityScope } from "../courseActivityScope";
import { usPracticeSolution } from "../usPracticeSolution";
import { learnerVisibleQuestionFilter } from "../questionGovernance";
import { issuePracticeReceipt, practiceIdentity } from "../practiceQuestionReceipt";
import { resolveAttemptAttribution } from "../teams/attemptAttribution";
import { reviewedExamRow } from "../practiceRevision";
import { pickQuick10, type Quick10History } from "../quick10Selection";
import { issueAssessmentActivity } from "../assessmentActivity";
import {
  buildPreviewSample, learnerQuestionColumns, OIT_PREVIEW_CALC_MINIMUMS, parseLearnerQuestions,
  previewLimitForRequest, previewRowsForBank, practiceActivityItems, quizRouter,
} from "./quizRouter";

const HISTORY_ROW_LIMIT = 20_000;

export const quick10Router = router({
  /**
   * The courses this learner can open and the one Quick 10 should use by default (the one studied most recently).
   * Anonymous visitors get an empty list.
   */
  courses: publicProcedure.query(async ({ ctx }) => {
    const identity = resolveVerifiedIdentity(ctx);
    if (identity.type === "anonymous") return { courses: [], currentCourseKey: null as string | null, currentByTrade: {} as Partial<Record<TradeId, string>> };
    const accessible = await getAccessibleCoursesForIdentity(identity);
    const focus = await resolvePrimaryStudyFocus({ email: identity.email, unlockedExamTypes: accessible.map(c => c.courseKey) });
    const current = accessible.find(c => c.courseKey === focus.courseKey)?.courseKey
      ?? (focus.courseKey ? resolveCourseKey(focus.courseKey)?.courseKey ?? null : null)
      ?? accessible[0]?.courseKey ?? null;
    // Where the dashboard opens when the learner switches trade: the same rules, inside that trade.
    const byTrade = Map.groupBy(accessible, tradeOf);
    const currentByTrade: Partial<Record<TradeId, string>> = {};
    if (byTrade.size > 1) for (const [trade, inTrade] of byTrade) {
      const own = await resolvePrimaryStudyFocus({ email: identity.email, unlockedExamTypes: inTrade.map(c => c.courseKey) });
      currentByTrade[trade] = inTrade.find(c => c.courseKey === own.courseKey)?.courseKey ?? inTrade[0].courseKey;
    }
    return {
      courses: accessible.map(c => ({ courseKey: c.courseKey, displayName: c.displayName, shortName: c.shortName })),
      currentCourseKey: current,
      currentByTrade,
    };
  }),

  /** POST so an access token never appears in a URL. */
  start: publicProcedure
    .input(z.object({
      usPractice: z.literal(true).optional(),
      courseKey: z.string().min(1).max(64).optional(),
      accessToken: z.string().max(8192).optional(),
      questionCount: z.union([z.literal(1), z.literal(10)]).default(10),
      firstAttemptsOnly: z.boolean().optional(),
      resume: z.object({
        sessionId: z.string().uuid(),
        questionIds: z.array(z.number().int().positive()).min(1).max(10),
        locked: z.boolean(),
      }).strict().optional(),
    }).optional())
    .mutation(async ({ ctx, input }) => {
      const db = await getDb();
      if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Database unavailable" });

      // The course: the one asked for, or else the one the learner studied most recently.
      let requested = input?.courseKey;
      if (!requested) {
        const email = ctx.user ? ctx.user.email : ctx.studentEmail;
        const entitlements = email ? await resolveEntitlementsByEmail(email, ctx.user?.id) : null;
        requested = (await resolvePrimaryStudyFocus({ email, unlockedExamTypes: entitlements?.unlockedExamTypes ?? [] })).courseKey ?? undefined;
      }
      if (!requested || !resolveCourseKey(requested)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Choose a course to practise." });
      }
      const { course } = courseActivityScope(requested, { requireActive: true });

      const hasAccess = await resolveAccessForRequest(ctx, course.courseKey, { accessToken: input?.accessToken });

      const rows = await db.select(learnerQuestionColumns).from(questions)
        .where(and(eq(questions.bankKey, course.questionBankKey), learnerVisibleQuestionFilter()))
        .orderBy(questions.questionNum);

      // Without the course, only the free preview questions are ever drawn from.
      const eligibleRows = hasAccess ? rows : buildPreviewSample(
        previewRowsForBank(rows, course.questionBankKey),
        previewLimitForRequest({ bankKey: course.courseKey, previewSurface: "practice" }),
        "practice",
        resolveCourseKey(course.courseKey)?.track === "oit" ? OIT_PREVIEW_CALC_MINIMUMS.practice : 0,
      );
      // Quick 10 shows text only, so leave out questions that need a circuit drawing.
      const parsed = parseLearnerQuestions(usStudyRows(eligibleRows, course.questionBankKey, input?.usPractice))
        .filter(question => !question.diagramId);

      // What this learner has done with each question so far (newest attempt per question).
      const actor = await practiceIdentity(ctx, input?.accessToken);
      const issued = await resolveLearningIdentity(actor.context);
      const history = new Map<number, Quick10History>();
      let candidates = parsed;
      if (input?.firstAttemptsOnly) {
        if (!issued.userId && !issued.studentEmail) {
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in to practise questions you have not answered yet." });
        }
        // The normal Quick 10 can reuse misses. A first-try set must exclude
        // even the oldest saved attempt, outside the recent-history cap.
        const attempted = await db.select({ questionId: questionAttempts.questionId }).from(questionAttempts)
          .where(and(attemptIdentityFilter(issued.userId, issued.studentEmail), attemptCourseFilter(course.courseKey)))
          .groupBy(questionAttempts.questionId);
        const answered = new Set(attempted.map(a => a.questionId));
        candidates = parsed.filter(q => !answered.has(q.id));
      } else if (issued.userId || issued.studentEmail) {
        const attempts = await db.select({ questionId: questionAttempts.questionId, correct: questionAttempts.correct, createdAt: questionAttempts.createdAt })
          .from(questionAttempts)
          .where(and(attemptIdentityFilter(issued.userId, issued.studentEmail), attemptCourseFilter(course.courseKey)))
          .orderBy(desc(questionAttempts.createdAt), desc(questionAttempts.id))
          .limit(HISTORY_ROW_LIMIT);
        for (const a of attempts) {
          if (!history.has(a.questionId)) history.set(a.questionId, { lastCorrect: a.correct === "yes", lastAttemptAt: a.createdAt.getTime() });
        }
      }

      // The browser supplies only navigation hints. A confirmed prefix must
      // come from this learner's Quick 10 attempts in the same course. Recheck
      // every remaining item against today's preview, market and first-try set.
      const resume = input?.resume;
      let progress: { answered: number; correct: number } | null = null;
      let remaining: typeof parsed | undefined;
      if (resume && (issued.userId || issued.studentEmail) && resume.locked === !hasAccess &&
          resume.questionIds.length <= (input?.questionCount ?? 10) &&
          new Set(resume.questionIds).size === resume.questionIds.length) {
        const saved = await db.select({ questionId: questionAttempts.questionId, correct: questionAttempts.correct })
          .from(questionAttempts)
          .where(and(attemptIdentityFilter(issued.userId, issued.studentEmail),
            eq(questionAttempts.courseKey, course.courseKey), eq(questionAttempts.bankKey, course.questionBankKey),
            eq(questionAttempts.quizMode, "quick10"), eq(questionAttempts.sessionId, resume.sessionId)))
          .orderBy(questionAttempts.id).limit(11);
        const eligible = new Map(candidates.map(q => [q.id, q]));
        const unanswered = resume.questionIds.slice(saved.length);
        if (saved.length && saved.every((row, i) => row.questionId === resume.questionIds[i] &&
              parsed.some(q => q.id === row.questionId)) && unanswered.every(id => eligible.has(id))) {
          progress = { answered: saved.length, correct: saved.filter(row => row.correct === "yes").length };
          remaining = unanswered.map(id => eligible.get(id)!);
        }
      }
      const picks = remaining ?? pickQuick10(candidates.map(q => ({ questionNum: q.id, module: q.module, q })), history)
        .slice(0, input?.questionCount ?? 10).map(p => p.question.q);
      const attribution = hasAccess ? await resolveAttemptAttribution(issued, course.courseKey) : undefined;
      const attemptToken = await issuePracticeReceipt(course.questionBankKey, picks.map(q => q.id), actor.owner, !hasAccess, attribution);
      const activityTracking = await issueAssessmentActivity(actor.context, { courseKey: course.courseKey, mode: "quick10", timed: false, items: practiceActivityItems(picks) }, attribution);

      return {
        courseKey: course.courseKey,
        courseName: course.displayName,
        locked: !hasAccess,
        attemptToken,
        activityTracking,
        progress,
        // Deliberately no correctIndex, explanation, steps or tip: those come back from quick10.answer.
        questions: picks.map(question => {
          const { id, module, topic, difficulty, cognitiveLevel, isCalc, question: text, options } = question;
          return { id, module, topic, difficulty, cognitiveLevel, isCalc, question: text, options };
        }),
      };
    }),

  answer: publicProcedure
    .input(z.object({
      courseKey: z.string().min(1).max(64),
      questionId: z.number().int().positive(),
      selectedIndex: z.number().int().min(0).max(3),
      sessionId: z.string().uuid(),
      operationId: z.string().uuid().optional(),
      confidence: z.enum(["low", "medium", "high"]).optional(),
      attemptToken: z.string().max(16384),
      accessToken: z.string().max(8192).optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const { course } = courseActivityScope(input.courseKey, { requireActive: true });

      // The one attempt store. It checks the receipt, the access and the question before it saves.
      const saved = await quizRouter.createCaller(ctx).logAttempt({
        examType: course.courseKey,
        bankKey: course.questionBankKey,
        questionId: input.questionId,
        selectedIndex: input.selectedIndex,
        quizMode: "quick10",
        sessionId: input.sessionId,
        operationId: input.operationId,
        confidence: input.confidence,
        accessToken: input.accessToken,
        attemptToken: input.attemptToken,
      });
      // Not saved (no receipt for this question, no access, or a problem): reveal nothing.
      if (!saved || saved.success !== true) return { saved: false as const };

      const db = await getDb();
      if (!db) return { saved: false as const };
      const [raw] = await db.select({ question: questions.question, options: questions.options, correctIndex: questions.correctIndex, explanation: questions.explanation, steps: questions.steps, tip: questions.tip })
        .from(questions)
        .where(and(eq(questions.bankKey, course.questionBankKey), eq(questions.questionNum, input.questionId), learnerVisibleQuestionFilter()))
        .limit(1);
      if (!raw) return { saved: false as const };
      const row = reviewedExamRow(course.questionBankKey, input.questionId, raw);
      let steps: { l: string; c: string }[] | undefined;
      try { steps = row.steps ? JSON.parse(row.steps) as { l: string; c: string }[] : undefined; } catch { steps = undefined; }
      return {
        saved: true as const,
        correct: saved.correct === true,
        correctIndex: row.correctIndex,
        ...usPracticeSolution(course.questionBankKey, input.questionId, row.explanation, steps),
        tip: row.tip ?? undefined,
      };
    }),
});

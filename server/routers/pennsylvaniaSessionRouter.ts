import { observePaidCourse } from "../paidCourseActivation";
import { createHash, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray } from "drizzle-orm";
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { examResults, questionAttempts, questions } from "../../drizzle/schema";
import { getCourseByKey } from "../../shared/courseRegistry";
import { paCourses, paForms, paSessionLimit, paSessionMinutes, paTests, type PaCourse, type PaTest } from "../../shared/pennsylvaniaSession";
import { resolveAccessForRequest } from "../_core/accessService";
import type { TrpcContext } from "../_core/context";
import { ENV } from "../_core/env";
import { resolveLearningIdentity } from "../_core/learningIdentity";
import { publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { activeMockQuestion, mockOwner, MOCK_SUBMISSION_GRACE_MS } from "../mockExamSession";
import { drawPaForm, paPool, paSupplementFloor, type PaRow } from "../pennsylvaniaSessionPool";
import { practiceIdentity } from "../practiceQuestionReceipt";
import { learnerVisibleQuestionFilter } from "../questionGovernance";
import { resolveAttemptAttribution, validateIssuedAttribution } from "../teams/attemptAttribution";
import { learnerQuestionColumns, parseLearnerQuestions } from "./quizRouter";

const audience = "echelon-pa-sitting-v1";
const duration = paSessionMinutes * 60_000;
const auth = z.object({ course: z.enum(paCourses), accessToken: z.string().max(8192).optional() });
const bound = auth.extend({ owner: z.string().min(1).max(128) });
const receipt = bound.extend({ token: z.string().min(1).max(16000) });
const selected = z.array(z.enum(paTests)).min(1).max(paSessionLimit);
const form = z.object({
  test: z.enum(paTests), id: z.string().uuid(), numbers: z.array(z.number().int()).min(1).max(100),
  digest: z.string(), attribution: z.object({
    orgId: z.number().nullable(), organizationMemberId: z.number().nullable(), flexLicenceId: z.number().nullable(),
  }),
});
const sitting = z.object({
  course: z.enum(paCourses), owner: z.string(), deadline: z.number().int(),
  forms: z.array(form).min(1).max(paSessionLimit),
});
type Credentials = z.infer<typeof auth>;
type Answers = (number | null)[];
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("base64url");

function secret() {
  if (!ENV.cookieSecret) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Exam signing unavailable." });
  return new TextEncoder().encode(ENV.cookieSecret);
}
function reject(): never {
  throw new TRPCError({ code: "BAD_REQUEST", message: "This session is invalid or expired. Check the course and sign-in." });
}

async function authorized(ctx: TrpcContext, input: Credentials, courses: readonly PaCourse[]) {
  // Check the original identity and token scope on every test. A subscription
  // token must cover the selected course even when another purchase exists.
  const allowed = await Promise.all(courses.map(async course => getCourseByKey(course)?.isActive &&
    await resolveAccessForRequest(ctx, course, { accessToken: input.accessToken }) ? course : null));
  const identity = await resolveLearningIdentity((await practiceIdentity(ctx, input.accessToken)).context);
  if (!allowed.includes(input.course) || (!identity.userId && !identity.studentEmail)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "An active Pennsylvania course pass is required." });
  }
  return { allowed, identity, owner: mockOwner(identity) };
}

async function load(ctx: TrpcContext, input: z.infer<typeof bound>, tests: PaTest[]) {
  if (new Set(tests).size !== tests.length) reject();
  const courses = [...new Set(tests.map(test => paForms[test].course))];
  if (!courses.includes(input.course)) reject();
  const { allowed, identity, owner } = await authorized(ctx, input, courses);
  if (owner !== input.owner || allowed.includes(null)) {
    throw new TRPCError({ code: "FORBIDDEN", message: "Check your sign-in and access to each selected course." });
  }
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "The question bank is temporarily unavailable." });
  const banks = new Map<PaCourse, PaRow[]>();
  for (const course of courses) {
    const rows = await db.select(learnerQuestionColumns).from(questions)
      .where(and(eq(questions.bankKey, course), learnerVisibleQuestionFilter()));
    banks.set(course, parseLearnerQuestions(rows));
  }
  function pool(test: PaTest) {
    return paPool(test, banks.get(paForms[test].course)!);
  }
  return { db, identity, pool };
}

function deliver(token: string, deadline: number, sections: { test: PaTest; rows: PaRow[] }[]) {
  return {
    token, deadline, serverTime: Date.now(),
    sections: sections.map(({ test, rows }) => ({ test, questions: rows.map(activeMockQuestion) })),
  };
}

async function resume(ctx: TrpcContext, input: z.infer<typeof receipt>) {
  const key = secret();
  let session: z.infer<typeof sitting>;
  try {
    const { payload } = await jwtVerify(input.token, key, { algorithms: ["HS256"], audience });
    session = sitting.parse(payload);
  } catch { return reject(); }
  if (session.owner !== input.owner || session.course !== input.course) reject();
  const { db, identity, pool } = await load(ctx, input, session.forms.map(item => item.test));
  const sections = session.forms.map(section => {
    const available = new Map(pool(section.test).map(q => [q.id, q]));
    const rows = section.numbers.map(n => available.get(n));
    // A changed, held or removed question can never be silently replaced or
    // graded with a new answer. The browser token contains no answer keys.
    if (rows.length !== paForms[section.test].count || rows.some(q => !q) || hash(rows) !== section.digest) {
      throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This question set changed. Start a new session to use the current questions." });
    }
    return { ...section, rows: rows as PaRow[] };
  });
  return { db, identity, sections, deadline: session.deadline };
}

function mark(test: PaTest, rows: PaRow[], answers: Answers) {
  const profile = paForms[test];
  if (answers.length !== rows.length) reject();
  let score = 0;
  const breakdown: Record<string, { total: number; correct: number }> = {};
  const review = rows.map((q, i) => {
    const correct = answers[i] === q.correctIndex;
    const group = breakdown[q.module] ??= { total: 0, correct: 0 };
    group.total++;
    if (correct) { score++; group.correct++; }
    return { correctIndex: q.correctIndex, explanation: q.explanation };
  });
  return { test, score, passed: score >= profile.minimum, breakdown, review };
}

export const pennsylvaniaSessionRouter = router({
  available: publicProcedure.input(auth.strict()).mutation(async ({ ctx, input }) => {
    const { allowed, owner } = await authorized(ctx, input, paCourses);
    return { owner, tests: paTests.filter(test => allowed.includes(paForms[test].course)) };
  }),
  start: publicProcedure.input(bound.extend({ tests: selected }).strict()).mutation(async ({ ctx, input }) => {
    const { identity, pool } = await load(ctx, input, input.tests);
    const sections = input.tests.map(test => ({ test, rows: drawPaForm(test, pool(test)) }));
    const forms = await Promise.all(sections.map(async ({ test, rows }) => ({
      test, id: randomUUID(), numbers: rows.map(q => q.id), digest: hash(rows),
      attribution: await resolveAttemptAttribution(identity, paForms[test].course),
    })));
    const deadline = Date.now() + duration;
    const token = await new SignJWT({ course: input.course, owner: input.owner, deadline, forms })
      .setProtectedHeader({ alg: "HS256" }).setAudience(audience).setIssuedAt().setExpirationTime("24h").sign(secret());
    return deliver(token, deadline, sections);
  }),
  resume: publicProcedure.input(receipt.strict()).mutation(async ({ ctx, input }) => {
    const { deadline, sections } = await resume(ctx, input);
    return deliver(input.token, deadline, sections);
  }),
  submit: publicProcedure.input(receipt.extend({
    answers: z.array(z.array(z.number().int().min(0).max(3).nullable()).min(1).max(100)).min(1).max(paSessionLimit),
  }).strict()).mutation(async ({ ctx, input }) => {
    const receivedAt = Date.now();
    const { db, identity, sections, deadline } = await resume(ctx, input);
    if (sections.length !== input.answers.length) reject();
    const scores = sections.map(({ test, rows }, i) => mark(test, rows, input.answers[i]));
    const ids = sections.map(section => section.id);
    const payload = hash([ids, input.answers]);
    const existing = async () => {
      const saved = await db.select().from(examResults).where(inArray(examResults.sessionId, ids));
      if (!saved.length) return false;
      const attempts = await db.select({ digest: questionAttempts.operationPayloadHash, id: questionAttempts.sessionId })
        .from(questionAttempts).where(inArray(questionAttempts.sessionId, ids));
      if (saved.length !== ids.length || attempts.some(row => row.digest !== payload) ||
        sections.some(({ id, test }, index) => !attempts.some(a => a.id === id) ||
          !saved.some(row => row.sessionId === id && row.courseKey === paForms[test].course &&
            row.score === scores[index].score && row.total === paForms[test].count &&
            ((identity.userId && row.userId === identity.userId) ||
              (identity.studentEmail && row.studentEmail === identity.studentEmail))))) {
        throw new TRPCError({ code: "CONFLICT", message: "This session was already submitted with different answers." });
      }
      return true;
    };
    if (await existing()) return scores;
    if (receivedAt > deadline + MOCK_SUBMISSION_GRACE_MS) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "The submission window closed. No scores were saved. Start a new session." });
    }
    const attributions = await Promise.all(sections.map(({ test, attribution }) =>
      validateIssuedAttribution(identity, paForms[test].course, attribution)));
    try {
      // One transaction and one existing unique examResults ID per test. A
      // retry cannot generate partial reports or duplicate question attempts.
      await db.transaction(async tx => {
        for (const [index, { id, test, rows }] of sections.entries()) {
          const { course, count } = paForms[test];
          const { score, passed, breakdown } = scores[index];
          const { orgId, organizationMemberId, flexLicenceId } = attributions[index];
          const base = { userId: identity.userId, studentEmail: identity.studentEmail, orgId,
            organizationMemberId, sessionId: id, courseKey: course, bankKey: course };
          await tx.insert(examResults).values({
            ...base, score, total: count, passed: passed ? "yes" : "no",
            // Legacy examType is 32 characters. History uses courseKey first.
            examType: course.length > 32 ? "pa-ww-part1" : course,
            stream: course.includes("wastewater") ? "wastewater" : "water",
            // Avoid reporting a full shared sitting against each individual test.
            timeTakenSeconds: sections.length === 1 ? Math.floor((duration - Math.max(0, deadline - receivedAt)) / 1000) : null,
            moduleBreakdown: JSON.stringify(breakdown), calcOnly: "no",
          });
          await tx.insert(questionAttempts).values(rows.flatMap((q, j) => q.id >= paSupplementFloor ? [] : [{
            ...base, examType: course, topic: q.topic?.trim() || q.module, questionId: q.id,
            selectedIndex: input.answers[index][j], correct: input.answers[index][j] === q.correctIndex ? "yes" as const : "no" as const,
            difficulty: q.difficulty, quizMode: "mock", flexLicenceId, operationPayloadHash: payload,
          }]));
        }
      });
    } catch (error) {
      if (!await existing()) throw error;
      return scores;
    }
    for (const [i, section] of sections.entries()) {
      if (!attributions[i].orgId && !attributions[i].flexLicenceId && input.answers[i].some(answer => answer !== null)) {
        void observePaidCourse(ctx, paForms[section.test].course, "paid_course_answered");
      }
    }
    return scores;
  }),
});

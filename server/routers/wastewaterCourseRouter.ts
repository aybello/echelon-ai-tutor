import { withWorkedSteps } from "../wastewaterCourses/workedCalculations";
import { nhWritten } from "../wastewaterCourses/newHampshireWritten";
import { observePaidCourse } from "../paidCourseActivation";
import { outlineMockProfile, outlineMockProfiles, outlineMockVersion, type OutlineGradeProfile } from "../../shared/outlineGradeMock";
import { outlineGradePool, selectOutlineGrade } from "../wastewaterCourses/outlineGradeMock";
import { treatmentMockProfile, treatmentMockProfiles, treatmentMockVersion, type TreatmentMockProfile } from "../../shared/treatmentGradeMock";
import { treatmentGradePool, selectScoredByTopic } from "../wastewaterCourses/treatmentGradeMock";
import { sdMockProfile, sdMockProfiles, sdMockVersion, type SDMockProfile } from "../../shared/sdWastewaterMock";
import { sdGradePool } from "../wastewaterCourses/sdWastewaterMock";
import { nyExamProfile, nyMockVersion, type NYExamProfile } from "../../shared/nyExamPrep";
import { nyMockPool, nyPracticeTopics, selectNYMock } from "../wastewaterCourses/nyMock";
import { createHmac } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { wastewaterPaths, wastewaterProductKey } from "../../shared/wastewaterPaths";
import { publicProcedure, router } from "../_core/trpc";
import { identityEmail, resolveVerifiedIdentity } from "../_core/accessService";
import { assertLearnerStateAllowed } from "../_core/assessmentOnlySession";
import { hasWastewaterPass } from "../wastewaterCourses/access";
import { banks, prompt, VERSION, type WastewaterBank } from "../wastewaterCourses/banks";
import { signedHandoff } from "../signedMockHandoff";
import { createSignedMock } from "../signedMock";
import { practiceProofs } from "../practiceTutorProof";
import { courseTutorInput, runCourseTutor, type CourseTutorAuthority } from "../courseTutor";

const learnerPrefix = "ww-";
// Open v1 tabs can finish their original 100-item attempt and view its receipt.
const legacyVersion = "ny-outline-2026-12-v1";
const nyVersions = z.enum([nyMockVersion, legacyVersion]);

type GradePlan = { kind: "ny"; profile: NYExamProfile; version: z.infer<typeof nyVersions> }
  | { kind: "outline"; profile: OutlineGradeProfile; version: typeof outlineMockVersion }
  | { kind: "sd"; profile: SDMockProfile; version: typeof sdMockVersion }
  | { kind: "treatment"; profile: TreatmentMockProfile; version: typeof treatmentMockVersion };

function authority(key: string, bank: WastewaterBank, plan?: GradePlan) {
  const path = wastewaterPaths.find(p => p.key === key);
  if (!path) throw new Error("Unregistered wastewater edition " + key);
  const exam = bank.metadata.exam;
  const profile = plan?.profile;
  const issuer = "echelon:private:" + key + (plan ? ":" + plan.version + ":" + plan.profile.grade : "");
  const regional = plan && plan.kind !== "ny" ? plan.profile : undefined;
  const ny = plan?.kind === "ny" ? plan.profile : undefined;
  const format = plan?.version === nyMockVersion ? ny : undefined;
  const pool = plan?.kind === "sd" ? sdGradePool(bank, plan.profile)
    : plan?.kind === "outline" ? outlineGradePool(bank, plan.profile)
    : plan?.kind === "treatment" ? treatmentGradePool(bank, plan.profile)
    : ny ? nyMockPool(bank, ny) : bank.mock;
  const gradeLabel = regional?.label ?? (ny ? "Grade " + ny.grade : undefined);
  const handoff = signedHandoff(issuer, VERSION);
  const mock = createSignedMock({ handoff,
    version: VERSION, issuer, type: "echelon-wastewater+jwt", poolSize: pool.length,
    questions: regional?.questions ?? format?.questions ?? exam.questions,
    unscored: plan?.kind === "outline" || plan?.kind === "sd" ? plan.profile.unscored : format?.unscored,
    guaranteed: profile ? 0 : 4, seconds: (regional?.durationMinutes ?? exam.durationMinutes) * 60,
    passPercent: regional?.passPercent ?? exam.passPercent,
    areas: profile ? profile.topics.map(t => t.area) : bank.lessons.map(l => l.area),
    data: () => ({ mock: pool }), prompt,
    selectFromShuffled: plan?.kind === "outline" ? order => selectOutlineGrade(plan.profile, pool, order)
      : regional ? order => selectScoredByTopic(regional, pool, order)
      : ny ? order => selectNYMock(ny, pool, order) : undefined,
    portablePractice: owner => owner.startsWith(learnerPrefix),
  });
  const proofs = practiceProofs("echelon:private:" + key + ":practice", "echelon-ww-practice+jwt", VERSION);
  function practice(id: string) {
    const item = bank.practice.find(q => q.id === id);
    if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Unknown practice question." });
    return withWorkedSteps(item);
  }
  const tutor: CourseTutorAuthority = {
    courseKey: key, version: VERSION, courseName: gradeLabel ? path.title + " · " + gradeLabel + " practice" : path.title, examFamily: "us-state", subject: "water_operator",
    usContext: { stateName: path.state, unitConvention: "us-customary" },
    async resolve(owner, ref) {
      const context = ref.kind === "practice"
        ? { row: practice(ref.id), selectedIndex: await proofs.verifyPracticeTutorProof(owner, ref.id, ref.feedback) }
        : await mock.readReview(owner, ref.receipt).then(report => {
          const row = report.items.find(q => q.id === ref.id);
          if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Question not in this report." });
          return { row: withWorkedSteps(row), selectedIndex: row.selected };
        });
      const { row, selectedIndex } = context;
      return { selectedIndex, question: {
        questionRef: row.id, module: row.topic, topic: row.topic, question: row.stem, options: row.options,
        correctIndex: row.key, explanation: row.explanation, tip: null,
        steps: row.steps.map((c, i) => ({ l: "Step " + (i + 1), c })),
      } };
    },
  };
  return { mock, handoff, tutor, proofs, practice, bank, productKey: wastewaterProductKey(path.stream) };
}

const courses = new Map(Object.entries(banks).map(([key, bank]) => [key, authority(key, bank)]));
// The course, grade and version bind attempts and receipts to one blueprint
// inside the existing stream pass. The general and NY v1 issuers stay intact.
const gradeAuthorities = new Map<string, ReturnType<typeof authority>>();
function gradeAuthority(key: string, bank: WastewaterBank, { grade, version }: {
  grade: string; version: GradePlan["version"];
}) {
  const id = key + ":" + version + ":" + grade;
  const cached = gradeAuthorities.get(id);
  if (cached) return cached;
  let plan: GradePlan;
  if (version === outlineMockVersion) {
    const profile = outlineMockProfile(key, grade);
    if (!profile) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid grade for this wastewater outline." });
    plan = { kind: "outline", profile, version };
  } else if (version === sdMockVersion) {
    const profile = sdMockProfile(key, grade);
    if (!profile) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid South Dakota grade for this course." });
    plan = { kind: "sd", profile, version };
  } else if (version === treatmentMockVersion) {
    const profile = treatmentMockProfile(key, grade);
    if (!profile) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid treatment grade for this course." });
    plan = { kind: "treatment", profile, version };
  } else {
    const path = wastewaterPaths.find(p => p.key === key && p.code === "NY");
    const profile = path && nyExamProfile("wastewater-" + path.stream, grade);
    if (!profile || grade !== profile.grade) throw new TRPCError({ code: "BAD_REQUEST", message: "Invalid New York grade." });
    plan = { kind: "ny", profile, version };
  }
  const selected = authority(key, bank, plan);
  gradeAuthorities.set(id, selected);
  return selected;
}
const device = z.string().uuid();
const answers = z.array(z.number().int().min(0).max(3).nullable()).min(50).max(125);
const ticket = z.string().min(1).max(16384);

// OTP and OAuth sessions for the same verified mailbox share a draft. Never
// place the address itself in a ticket, response or browser storage key.
const authenticated = publicProcedure.use(({ ctx, next }) => {
  ctx.res.setHeader("Cache-Control", "private, no-store");
  assertLearnerStateAllowed(ctx);
  const identity = resolveVerifiedIdentity(ctx);
  if (ctx.user?.role === "admin" && ctx.user.id != null) {
    return next({ ctx: { identity, owner: String(ctx.user.id), reviewer: true } });
  }
  const email = identityEmail(identity);
  if (!email) throw new TRPCError({ code: "FORBIDDEN", message: "Sign in to access this course." });
  const key = process.env.JWT_SECRET;
  if (!key?.trim()) throw new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Course identity is unavailable." });
  const owner = learnerPrefix + createHmac("sha256", key).update("echelon:wastewater:owner:v1:").update(email).digest("base64url");
  return next({ ctx: { identity, owner, reviewer: false } });
});

const scoped = authenticated.input(z.object({
  sdMock: z.object({ grade: z.string().min(1).max(3), version: z.literal(sdMockVersion) }).strict().optional(),
  treatmentMock: z.object({ grade: z.string().min(1).max(2), version: z.literal(treatmentMockVersion) }).strict().optional(),
  outlineMock: z.object({ grade: z.string().min(1).max(3), version: z.literal(outlineMockVersion) }).strict().optional(),
  nyMock: z.object({ grade: z.string().max(2), version: nyVersions }).strict().optional(),
  key: z.string().min(1).max(64), owner: z.string().min(1).max(128), version: z.literal(VERSION),
})).use(async ({ ctx, input, next }) => {
  if (input.owner !== ctx.owner)
    throw new TRPCError({ code: "FORBIDDEN", message: "Course identity changed." });
  const course = courses.get(input.key);
  if (!course) throw new TRPCError({ code: "NOT_FOUND", message: "Course unavailable." });
  // Recheck an exact personal pass or a current named US seat on every
  // operation. A signed ticket or another stream alone never grants access.
  if (!ctx.reviewer && !(await hasWastewaterPass(ctx.identity, course.productKey))) {
    void observePaidCourse(ctx, course.productKey, "paid_course_denied");
    throw new TRPCError({ code: "FORBIDDEN", message: "An active Exam Pass for this stream is required." });
  }
  if ([input.nyMock, input.treatmentMock, input.sdMock, input.outlineMock].filter(Boolean).length > 1)
    throw new TRPCError({ code: "BAD_REQUEST", message: "Select one mock format." });
  const format = input.outlineMock ?? input.sdMock ?? input.treatmentMock ?? input.nyMock;
  const selected = format ? gradeAuthority(input.key, course.bank, format) : course;
  return next({ ctx: { course: selected } });
});

// Only the practice response includes learning aids. Timed attempts use prompt alone.
const practiceDifficulty = { e: "easy", m: "medium", h: "hard" } as const;

export const wastewaterCourseRouter = router({
  identity: authenticated.input(z.void()).mutation(({ ctx }) => ({ owner: ctx.owner })),
  open: scoped.mutation(async ({ ctx }) => {
    void observePaidCourse(ctx, ctx.course.productKey, "paid_course_granted");
    const { metadata, practice, cards, lessons, references } = ctx.course.bank;
    const ny = metadata.key === "us-ww-ny-treatment" || metadata.key === "us-ww-ny-collection";
    const treatment = treatmentMockProfiles(metadata.key).length > 0;
    return { owner: ctx.owner, version: VERSION, ...(!ctx.reviewer && await ctx.course.handoff.available() ? { transferEnabled: true } : {}), ...(treatment ? { treatmentMockVersion } : {}),
      ...(metadata.key === "us-ww-nh-treatment" ? { nhWritten } : {}),
      ...(sdMockProfiles(metadata.key).length ? { sdMockVersion } : {}),
      ...(outlineMockProfiles(metadata.key).length ? { outlineMockVersion } : {}),
      ...(ny ? { nyMockVersion, nyPractice: nyPracticeTopics(ctx.course.bank) } : {}), suite: metadata, practice: practice.map(q => ({
        ...prompt(q), difficulty: practiceDifficulty[q.difficulty], isCalculation: Boolean(q.calculation),
      })), cards, lessons, references };
  }),
  practiceAnswer: scoped.input(z.object({ id: z.string().min(1).max(128), choice: z.number().int().min(0).max(3) }))
    .mutation(async ({ ctx, input }) => {
      const { id, key, explanation, steps } = ctx.course.practice(input.id);
      const tutorReceipt = await ctx.course.proofs.signPracticeTutorProof(ctx.owner, id, input.choice);
      void observePaidCourse(ctx, ctx.course.productKey, "paid_course_answered");
      return { id, key, correct: key === input.choice, explanation, steps, tutorReceipt };
    }),
  start: scoped.mutation(({ ctx, input }) => {
    if (input.nyMock?.version === legacyVersion)
      throw new TRPCError({ code: "BAD_REQUEST", message: "Reload this course to start the current exam format." });
    return ctx.course.mock.startMock(ctx.owner);
  }),
  saveTransfer: scoped.input(z.object({ ticket, device: device.optional(), pos: z.number().int().min(0).max(124), answers }))
    .mutation(({ ctx, input }) => {
      if (ctx.reviewer) throw new TRPCError({ code: "FORBIDDEN" });
      return ctx.course.mock.saveTransfer(ctx.owner, input.ticket, { pos: input.pos, answers: input.answers }, input.device);
    }),
  claimTransfer: scoped.input(z.object({ device })).mutation(({ ctx, input }) => {
    if (ctx.reviewer) throw new TRPCError({ code: "FORBIDDEN" });
    return ctx.course.mock.claimTransfer(ctx.owner, input.device);
  }),
  resume: scoped.input(z.object({ ticket, device: device.optional() })).mutation(({ ctx, input }) => ctx.course.mock.resumeMock(ctx.owner, input.ticket, input.device)),
  // The verified course authority checks the exact length for this grade.
  // Existing clients and receipts retain the exact original response by
  // default. New clients can request working after the signed grade is read.
  finish: scoped.input(z.object({ ticket, answers, device: device.optional(), workedReview: z.boolean().optional() }))
    .mutation(async ({ ctx, input }) => {
      const report = await ctx.course.mock.finishMock(ctx.owner, input.ticket, input.answers, input.device);
      if (input.answers.some(answer => answer !== null)) void observePaidCourse(ctx, ctx.course.productKey, "paid_course_answered");
      return input.workedReview && report.status === "submitted"
        ? { ...report, items: report.items.map(withWorkedSteps) } : report;
    }),
  review: scoped.input(z.object({ ticket, workedReview: z.boolean().optional() })).mutation(async ({ ctx, input }) => {
    const report = await ctx.course.mock.readReview(ctx.owner, input.ticket);
    return input.workedReview ? { ...report, items: report.items.map(withWorkedSteps) } : report;
  }),
  tutor: scoped.input(z.object(courseTutorInput.shape))
    .mutation(({ ctx, input, signal }) => runCourseTutor(ctx.course.tutor, ctx.owner, { ctx, input, signal },
      ctx.reviewer ? null : ctx.course.productKey)),
});

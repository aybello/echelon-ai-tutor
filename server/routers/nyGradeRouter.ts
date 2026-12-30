import { observePaidCourse } from "../paidCourseActivation";
import { createHmac } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { nyGradePaths, nyStreamTitles } from "../../shared/nyGradePractice";
import { wastewaterProductKey } from "../../shared/wastewaterPaths";
import { publicProcedure, router } from "../_core/trpc";
import { assertLearnerStateAllowed } from "../_core/assessmentOnlySession";
import { identityEmail, resolveAccessForRequest, resolveVerifiedIdentity } from "../_core/accessService";
import { courseTutorInput, runCourseTutor, type CourseTutorAuthority } from "../courseTutor";
import { nyBank, nyReleased, nyRevision } from "../nyGrade/library";
import { issuePracticeReceipt, permitsPracticeAttempt } from "../practiceQuestionReceipt";
import { practiceProofs } from "../practiceTutorProof";
import { hasWastewaterPass } from "../wastewaterCourses/access";

const item = z.number().int().min(1).max(1000);
const invalid = () => new TRPCError({ code: "BAD_REQUEST", message: "Reopen this grade to continue." });
const denied = () => new TRPCError({ code: "FORBIDDEN", message: "An active pass for this stream is required." });
const privateOnly = publicProcedure.use(({ ctx, next }) => {
  ctx.res.setHeader("Cache-Control", "private, no-store");
  assertLearnerStateAllowed(ctx);
  const reviewer = ctx.user?.role === "admin" && ctx.user.id != null;
  return next({ ctx: { reviewer } });
});

// Resolve an existing product server-side. No new entitlement is issued.
// Recheck release, pass and learner on each read, answer and tutor request.
const allowed = privateOnly.input(z.object({ path: z.string().min(1).max(64) })).use(async ({ ctx, input, next }) => {
  const path = nyGradePaths.find(p => p.id === input.path);
  if (!path) throw invalid();
  const identity = resolveVerifiedIdentity(ctx);
  const email = identityEmail(identity);
  const ww = path.stream === "wastewater-treatment" || path.stream === "wastewater-collection";
  const product = ww ? wastewaterProductKey(path.stream === "wastewater-collection" ? "collection" : "treatment") : "ny-" + path.stream;
  if (!ctx.reviewer) {
    if (!nyReleased() || !email) throw denied();
    const permitted = ww ? await hasWastewaterPass(identity, product) : await resolveAccessForRequest(ctx, product);
    if (!permitted) {
      void observePaidCourse(ctx, product, "paid_course_denied");
      throw denied();
    }
  }
  const secret = process.env.JWT_SECRET;
  if (!secret?.trim()) throw new TRPCError({ code: "SERVICE_UNAVAILABLE" });
  const owner = createHmac("sha256", secret).update("ny-practice:" + (ctx.reviewer ? "admin:" + ctx.user!.id : "learner:" + email)).digest("hex");
  const scope = path.id + ":" + nyRevision;
  const bank = nyBank(path);
  const proofs = practiceProofs("echelon:" + scope, "ny-practice+jwt", nyRevision);
  return next({ ctx: { path, product, owner, scope, bank, proofs } });
});
// This receipt binds an already graded choice to this learner and bank
// revision. It cannot authorize course access or a new answer.
function reviewReceipt(owner: string, scope: string, id: number, choice: number | null) {
  return createHmac("sha256", process.env.JWT_SECRET!)
    .update(JSON.stringify(["ny-round-review-v1", owner, scope, id, choice])).digest("hex");
}

const bound = allowed.input(z.object({ owner: z.string().length(64), version: z.literal(nyRevision) }))
  .use(({ ctx, input, next }) => {
    if (input.owner !== ctx.owner) throw denied();
    return next();
  });

export const nyGradeRouter = router({
  status: privateOnly.query(({ ctx }) => ({ enabled: ctx.reviewer || nyReleased() })),
  open: allowed.mutation(async ({ ctx }) => {
    void observePaidCourse(ctx, ctx.product, "paid_course_granted");
    return {
      path: ctx.path.id, owner: ctx.owner, version: nyRevision, notes: ctx.bank.notes,
      index: ctx.bank.questions.map(({ id, module, difficulty, isCalc }) => ({ id, module, difficulty, isCalc })),
    };
  }),
  page: bound.input(z.object({ ids: z.array(item).min(1).max(20).refine(v => new Set(v).size === v.length) }))
    .mutation(async ({ ctx, input }) => ({
      token: await issuePracticeReceipt(ctx.scope, input.ids, ctx.owner, false),
      items: input.ids.map(id => {
        const { module, question, difficulty, isCalc, options } = ctx.bank.questions[id-1];
        return { id, module, question, difficulty, isCalc, options };
      }),
    })),
  answer: bound.input(z.object({ id: item, includeReview: z.literal(true).optional(), token: z.string().max(4096), choice: z.number().int().min(0).max(3).nullable() }))
    .mutation(async ({ ctx, input }) => {
      if (!await permitsPracticeAttempt(input.token, ctx.scope, input.id, ctx.owner, true)) throw invalid();
      const { id, correctIndex, explanation, steps } = ctx.bank.questions[input.id-1];
      const feedback = input.choice === null ? null : await ctx.proofs.signPracticeTutorProof(ctx.owner, String(id), input.choice);
      if (feedback) void observePaidCourse(ctx, ctx.product, "paid_course_answered");
      return { id, correctIndex, explanation, steps, feedback, ...(input.includeReview && {
        review: reviewReceipt(ctx.owner, ctx.scope, id, input.choice),
      }) };
    }),
  // Restore feedback without resubmitting answers or recording new attempts.
  review: bound.input(z.object({ marks: z.array(z.object({
    id: item, choice: z.number().int().min(0).max(3).nullable(),
    review: z.string().regex(/^[0-9a-f]{64}$/),
  })).min(1).max(50).refine(rows => new Set(rows.map(row => row.id)).size === rows.length) }))
    .mutation(async ({ ctx, input }) => {
      if (input.marks.some(row => row.review !== reviewReceipt(ctx.owner, ctx.scope, row.id, row.choice))) throw invalid();
      return Promise.all(input.marks.map(async ({ id, choice }) => {
        const { module, question, difficulty, isCalc, options, correctIndex, explanation, steps } = ctx.bank.questions[id - 1];
        const feedback = choice === null ? null : await ctx.proofs.signPracticeTutorProof(ctx.owner, String(id), choice);
        return { id, module, question, difficulty, isCalc, options, correctIndex, explanation, steps, feedback };
      }));
    }),
  tutor: bound.input(z.object(courseTutorInput.shape)).mutation(async ({ ctx, input, signal }) => {
    const authority: CourseTutorAuthority = {
      courseKey: ctx.path.id, version: nyRevision, examFamily: "us-state", subject: "water_operator",
      usContext: { stateName: "New York", unitConvention: "us-customary" },
      courseName: "New York " + nyStreamTitles[ctx.path.stream] + " · Grade " + ctx.path.grade,
      async resolve(owner, reference) {
        if (reference.kind !== "practice") throw invalid();
        const selectedIndex = await ctx.proofs.verifyPracticeTutorProof(owner, reference.id, reference.feedback);
        const row = ctx.bank.questions[Number(reference.id)-1];
        if (!row || String(row.id) !== reference.id) throw invalid();
        const { module, topic, question, options, correctIndex, explanation, steps } = row;
        return { selectedIndex, question: { questionRef: reference.id, module, topic, question, options, correctIndex, explanation, steps, tip: null } };
      },
    };
    return runCourseTutor(authority, ctx.owner, { ctx, input, signal }, ctx.reviewer ? null : ctx.product);
  }),
});

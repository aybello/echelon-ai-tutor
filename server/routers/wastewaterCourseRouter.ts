import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { wastewaterPaths } from "../../shared/wastewaterPaths";
import { adminProcedure, router } from "../_core/trpc";
import { assertLearnerStateAllowed } from "../_core/assessmentOnlySession";
import { banks, prompt, VERSION, type WastewaterBank } from "../wastewaterCourses/banks";
import { createSignedMock } from "../signedMock";
import { practiceProofs } from "../practiceTutorProof";
import { courseTutorInput, runFreeCourseTutor, type FreeCourseTutorAuthority } from "../courseTutor";

function authority(key: string, bank: WastewaterBank) {
  const path = wastewaterPaths.find(p => p.key === key);
  if (!path) throw new Error("Unregistered wastewater edition " + key);
  const exam = bank.metadata.exam;
  const issuer = "echelon:private:" + key;
  const mock = createSignedMock({
    version: VERSION, issuer, type: "echelon-wastewater+jwt", questions: exam.questions, poolSize: exam.poolSize,
    guaranteed: 4, seconds: exam.durationMinutes * 60, passPercent: exam.passPercent,
    areas: bank.lessons.map(l => l.area), data: () => bank, prompt,
  });
  const proofs = practiceProofs(issuer + ":practice", "echelon-ww-practice+jwt", VERSION);
  function practice(id: string) {
    const item = bank.practice.find(q => q.id === id);
    if (!item) throw new TRPCError({ code: "NOT_FOUND", message: "Unknown practice question." });
    return item;
  }
  const tutor: FreeCourseTutorAuthority = {
    courseKey: key, version: VERSION, courseName: path.title, examFamily: "us-state", subject: "water_operator",
    usContext: { stateName: path.state, unitConvention: "us-customary" },
    async resolve(owner, ref) {
      const context = ref.kind === "practice"
        ? { row: practice(ref.id), selectedIndex: await proofs.verifyPracticeTutorProof(owner, ref.id, ref.feedback) }
        : await mock.readReview(owner, ref.receipt).then(report => {
          const row = report.items.find(q => q.id === ref.id);
          if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "Question not in this report." });
          return { row, selectedIndex: row.selected };
        });
      const { row, selectedIndex } = context;
      return { selectedIndex, question: {
        questionRef: row.id, module: row.topic, topic: row.topic, question: row.stem, options: row.options,
        correctIndex: row.key, explanation: row.explanation, tip: null,
        steps: row.steps.map((c, i) => ({ l: "Step " + (i + 1), c })),
      } };
    },
  };
  return { mock, tutor, proofs, practice, bank };
}

const courses = new Map(Object.entries(banks).map(([key, bank]) => [key, authority(key, bank)]));
const ticket = z.string().min(1).max(16384);

// Draft access is intentionally separate from products, guest trials and
// customer entitlements. All reads are private POSTs and recheck identity.
const scoped = adminProcedure.input(z.object({
  key: z.string().min(1).max(64), owner: z.string().min(1).max(128), version: z.literal(VERSION),
})).use(({ ctx, input, next }) => {
  ctx.res.setHeader("Cache-Control", "private, no-store");
  assertLearnerStateAllowed(ctx);
  if (ctx.user.id == null || input.owner !== String(ctx.user.id))
    throw new TRPCError({ code: "FORBIDDEN", message: "Review identity changed." });
  const course = courses.get(input.key);
  if (!course) throw new TRPCError({ code: "NOT_FOUND", message: "Course unavailable." });
  return next({ ctx: { course, owner: String(ctx.user.id) } });
});

export const wastewaterCourseRouter = router({
  open: scoped.mutation(({ ctx }) => {
    const { metadata, practice, cards, lessons, references } = ctx.course.bank;
    return { owner: ctx.owner, version: VERSION, suite: metadata, practice: practice.map(prompt), cards, lessons, references };
  }),
  practiceAnswer: scoped.input(z.object({ id: z.string().min(1).max(128), choice: z.number().int().min(0).max(3) }))
    .mutation(async ({ ctx, input }) => {
      const { id, key, explanation, steps } = ctx.course.practice(input.id);
      return { id, key, correct: key === input.choice, explanation, steps,
        tutorReceipt: await ctx.course.proofs.signPracticeTutorProof(ctx.owner, id, input.choice) };
    }),
  start: scoped.mutation(({ ctx }) => ctx.course.mock.startMock(ctx.owner)),
  resume: scoped.input(z.object({ ticket })).mutation(({ ctx, input }) => ctx.course.mock.resumeMock(ctx.owner, input.ticket)),
  finish: scoped.input(z.object({ ticket, answers: z.array(z.number().int().min(0).max(3).nullable()).length(100) }))
    .mutation(({ ctx, input }) => ctx.course.mock.finishMock(ctx.owner, input.ticket, input.answers)),
  review: scoped.input(z.object({ ticket })).mutation(({ ctx, input }) => ctx.course.mock.readReview(ctx.owner, input.ticket)),
  tutor: scoped.input(z.object(courseTutorInput.shape))
    .mutation(({ ctx, input, signal }) => runFreeCourseTutor(ctx.course.tutor, ctx.owner, { ctx, input, signal })),
});

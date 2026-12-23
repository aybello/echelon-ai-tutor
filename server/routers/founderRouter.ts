import { TRPCError } from "@trpc/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { acquisitionSpend, examOutcomes, examOutcomeReviews } from "../../drizzle/schema";
import { adminProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { outcomeRevision, readFounderReport, reportingWindow, verifiedOutcome } from "../founderMetrics";

async function database() {
  const db = await getDb();
  if (!db) throw new TRPCError({code: "SERVICE_UNAVAILABLE"});
  return db;
}

function conflict(): never {
  throw new TRPCError({ code: "CONFLICT", message: "This record changed. Refresh and check the current values." });
}

export const spendInput = z.object({
  channel: z.enum(["google", "meta"]),
  currency: z.enum(["cad", "usd"]),
  entries: z.array(z.object({
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    cents: z.number().int().min(0).max(1_000_000_000).nullable(),
    version: z.number().int().min(0).max(2_000_000_000),
  }).strict()).min(1).max(90),
}).strict().refine(({ entries }) => {
  const days = new Set(reportingWindow(90, new Date()).days);
  return entries.every(({day}) => days.delete(day));
}, "Enter each complete UTC day at most once.");

export const reviewInput = z.object({
  outcomeId: z.number().int().positive(),
  revision: z.string().regex(/^[a-f0-9]{64}$/),
  lastReviewId: z.number().int().nonnegative(),
  action: z.discriminatedUnion("decision", [
    z.object({ decision: z.literal("verified"), checkedOfficialEvidence: z.literal(true) }).strict(),
    z.object({ decision: z.literal("withdrawn"), confirmWithdrawal: z.literal(true) }).strict(),
  ]),
}).strict();

type Outcome = typeof examOutcomes.$inferSelect;
type Review = typeof examOutcomeReviews.$inferSelect;
export function checkReview(row: Outcome, prior: Review | null, input: z.infer<typeof reviewInput>, reviewer: string) {
  if (!reviewer.trim() || row.memberEmail.trim().toLowerCase() === reviewer.trim().toLowerCase())
    throw new TRPCError({code: "FORBIDDEN", message: "Ask a different administrator to review this result."});
  if (row.id !== input.outcomeId || outcomeRevision(row) !== input.revision ||
    (prior?.id ?? 0) !== input.lastReviewId || verifiedOutcome(row, prior) !== (input.action.decision === "withdrawn")) conflict();
  if (!row.examDate || row.examDate.toISOString().slice(0, 10) > new Date().toISOString().slice(0, 10) || row.result === "no_show")
    throw new TRPCError({code: "BAD_REQUEST", message: "A completed, dated sitting is required."});
}

const privateAdmin = adminProcedure.use(async ({ctx, next}) => {
  ctx.res.setHeader("Cache-Control", "private, no-store");
  const response = await next();
  if (!response.ok && response.error.code === "INTERNAL_SERVER_ERROR") {
    // Driver failures can contain SQL, learner email or other bound values.
    throw new TRPCError({code: "SERVICE_UNAVAILABLE", message: "The reporting service is unavailable."});
  }
  return response;
});

export const founderRouter = router({
  report: privateAdmin.input(z.object({days: z.union([z.literal(7), z.literal(30), z.literal(90)])}).strict())
    .query(async ({input}) => readFounderReport(await database(), input.days)),

  saveSpend: privateAdmin.input(spendInput).mutation(async ({ctx, input}) => {
    const db = await database();
    await db.transaction(async tx => {
      for (const {day, cents, version} of input.entries.sort((a,b) => a.day.localeCompare(b.day))) {
        const {channel, currency} = input;
        const record = { day, channel, currency, cents, version: version + 1, editedBy: ctx.user.id, editedAt: new Date() };
        if (version === 0) {
          try { await tx.insert(acquisitionSpend).values(record); }
          catch(error) {
            const err = error as {code?: string; cause?: {code?: string}};
            if ((err.cause?.code ?? err.code) === "ER_DUP_ENTRY") conflict();
            throw error;
          }
        } else {
          const [result] = await tx.update(acquisitionSpend).set(record).where(and(
            eq(acquisitionSpend.day, day), eq(acquisitionSpend.channel, channel),
            eq(acquisitionSpend.currency, currency), eq(acquisitionSpend.version, version)));
          if (result.affectedRows !== 1) conflict();
        }
      }
    });
    return {saved: input.entries.length};
  }),

  // POST only. No directory of learner identities, email in query URLs, notes or document uploads.
  findResults: privateAdmin.input(z.object({email: z.string().trim().toLowerCase().email().max(320)}).strict())
    .mutation(async ({input}) => {
      const db = await database();
      const rows = await db.select().from(examOutcomes).where(eq(examOutcomes.memberEmail,input.email))
        .orderBy(desc(examOutcomes.examDate), desc(examOutcomes.id));
      const results = [];
      for (const row of rows) {
        if (row.memberEmail.trim().toLowerCase() !== input.email || !row.examDate || row.result === "no_show") continue;
        const [review] = await db.select().from(examOutcomeReviews)
          .where(eq(examOutcomeReviews.outcomeId, row.id)).orderBy(desc(examOutcomeReviews.id)).limit(1);
        results.push({
          outcomeId: row.id, revision: outcomeRevision(row), lastReviewId: review?.id ?? 0,
          day: row.examDate.toISOString().slice(0,10), course: row.courseKey, result: row.result,
          source: row.orgId ? "Manager" : "Learner", verified: verifiedOutcome(row,review ?? null),
        });
      }
      return results;
    }),

  review: privateAdmin.input(reviewInput).mutation(async ({ctx, input}) => {
    const db = await database();
    await db.transaction(async tx => {
      const [row] = await tx.select().from(examOutcomes).where(eq(examOutcomes.id, input.outcomeId)).for("update");
      if (!row) conflict();
      const [prior] = await tx.select().from(examOutcomeReviews).where(eq(examOutcomeReviews.outcomeId, row.id))
        .orderBy(desc(examOutcomeReviews.id)).limit(1).for("update");
      checkReview(row, prior ?? null, input, ctx.user.email ?? "");
      await tx.insert(examOutcomeReviews).values({outcomeId: row.id, revision: outcomeRevision(row),
        decision: input.action.decision, reviewedBy: ctx.user.id});
    });
    return {decision: input.action.decision};
  }),
});

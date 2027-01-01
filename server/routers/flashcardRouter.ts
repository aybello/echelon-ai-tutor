import { createHash } from "node:crypto";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { publicProcedure, router } from "../_core/trpc";
import { resolveAccessForRequest } from "../_core/accessService";
import { assertLearnerStateAllowed } from "../_core/assessmentOnlySession";
import { ELECTRICIAN_309A_CARD_COUNT, electrician309aCards } from "../electrician309aCards";
import { TEXAS_ELECTRICIAN_CARD_COUNT, texasElectricianCards } from "../texasElectrician";
import { ELECTRICIAN_COURSE_KEYS, isElectricianCourse } from "../../shared/electricianCourses";
import { getDb } from "../db";
import { learnerVisibleQuestionFilter } from "../questionGovernance";
import { QUEBEC_STUDY_BANKS } from "../../shared/quebecStudyBanks";
import {
  flashcardProgress,
  flashcardProgressState,
  flashcardProgressOperations,
  questions,
} from "../../drizzle/schema";

const idSchema = z
  .union([z.number().int(), z.string().min(1).max(64)])
  .transform(String);
const courseInput = z.object({
  examType: z.string().min(1).max(64),
  expectedEmail: z.string().min(1).max(320).optional(),
  cacheScope: z.string().max(320).optional(),
});
const updateInput = courseInput.extend({
  operationId: z.string().uuid(),
  changes: z
    .array(z.object({ id: idSchema, known: z.boolean() }))
    .min(1)
    .max(1000),
  totalCards: z.number().int().min(0).max(20000),
});
/** Each electrician course has a deck of written cards, kept apart from its practice questions. */
const WRITTEN_DECKS = {
  "electrician-309a": { idPrefix: "309A-F-", count: ELECTRICIAN_309A_CARD_COUNT, load: electrician309aCards },
  "tx-journeyman-electrician": { idPrefix: "TXE-F-", count: TEXAS_ELECTRICIAN_CARD_COUNT, load: texasElectricianCards },
} as const;
/**
 * Cards marked known in the retired 309A deck were saved as plain question
 * numbers. They stay stored, but only the written deck's text IDs are counted.
 */
function inCurrentDeck(examType: string, saved: { knownIds: string[]; totalCards: number }) {
  if (!isElectricianCourse(examType)) return saved;
  const deck = WRITTEN_DECKS[examType];
  const knownIds = saved.knownIds.filter(id => id.startsWith(deck.idPrefix));
  return { knownIds, totalCards: Math.max(knownIds.length, deck.count) };
}

function parseIds(raw: string): string[] {
  const value = JSON.parse(raw);
  return z.array(idSchema).max(20000).parse(value);
}
function identity(ctx: {
  user?: { email: string | null } | null;
  studentEmail?: string | null;
}, expectedEmail?: string) {
  const email = (ctx.user?.email ?? ctx.studentEmail)?.trim().toLowerCase();
  if (!email)
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Sign in to save flashcards.",
    });
  if (expectedEmail !== undefined && expectedEmail.trim().toLowerCase() !== email)
    throw new TRPCError({
      code: "CONFLICT",
      message: "Your account changed. Reopen flashcards for this account.",
    });
  return email;
}
async function database() {
  const db = await getDb();
  if (!db)
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Progress could not be saved. Please retry.",
    });
  return db;
}
/** What every written deck has. A deck may add its own label, such as a task or a code section. */
type WrittenCard = { id: string; module: string; front: string; back: string; task?: string; section?: string };

export const flashcardRouter = router({
  /**
   * The written flashcards of an electrician course, for pass holders only. They are kept on the
   * server because a deck bundled with the page could be read without a pass.
   * A visitor gets the size of the deck and no card text.
   */
  getWrittenCards: publicProcedure
    .input(z.object({ courseKey: z.enum(ELECTRICIAN_COURSE_KEYS), accessToken: z.string().max(8192).optional() }))
    .query(async ({ input, ctx }) => {
      assertLearnerStateAllowed(ctx);
      ctx.res.setHeader("Cache-Control", "private, no-store");
      const locked = !(await resolveAccessForRequest(ctx, input.courseKey, { accessToken: input.accessToken }));
      const cards: readonly WrittenCard[] | null = await WRITTEN_DECKS[input.courseKey].load();
      return { available: cards !== null, locked, total: cards?.length ?? 0, cards: locked ? [] : cards ?? [] };
    }),
  getProgress: publicProcedure
    .input(courseInput)
    .query(async ({ input, ctx }) => {
      assertLearnerStateAllowed(ctx);
      const email = identity(ctx, input.expectedEmail),
        db = await database();
      const [state] = await db
        .select()
        .from(flashcardProgressState)
        .where(
          and(
            eq(flashcardProgressState.email, email),
            eq(flashcardProgressState.examType, input.examType)
          )
        )
        .limit(1);
      if (state)
        return inCurrentDeck(input.examType, {
          knownIds: parseIds(state.knownIds),
          totalCards: state.totalCards,
        });
      const legacy = await db
        .select()
        .from(flashcardProgress)
        .where(
          and(
            eq(flashcardProgress.email, email),
            eq(flashcardProgress.examType, input.examType)
          )
        );
      const knownIds = [...new Set(legacy.flatMap(r => parseIds(r.knownIds)))];
      return inCurrentDeck(input.examType, {
        knownIds,
        totalCards: Math.max(knownIds.length, ...legacy.map(r => r.totalCards)),
      });
    }),
  // Old replacement snapshots cannot safely express changes from a sampled deck.
  saveProgress: publicProcedure.input(z.unknown()).mutation(() => {
    throw new TRPCError({
      code: "PRECONDITION_FAILED",
      message:
        "Refresh this page to use reliable flashcard saving. Your old progress has been preserved.",
    });
  }),
  updateProgress: publicProcedure
    .input(updateInput)
    .mutation(async ({ input, ctx }) => {
      assertLearnerStateAllowed(ctx);
      const email = identity(ctx, input.expectedEmail),
        db = await database();
      const payloadHash = createHash("sha256")
        .update(
          JSON.stringify({
            examType: input.examType,
            changes: input.changes,
            totalCards: input.totalCards,
          })
        )
        .digest("hex");
      return db.transaction(async tx => {
        // The unique course row is also our transaction lock. Concurrent first saves
        // merge legacy progress exactly once, without altering legacy audit history.
        const legacy = await tx
          .select()
          .from(flashcardProgress)
          .where(
            and(
              eq(flashcardProgress.email, email),
              eq(flashcardProgress.examType, input.examType)
            )
          );
        const initial = [...new Set(legacy.flatMap(r => parseIds(r.knownIds)))];
        await tx
          .insert(flashcardProgressState)
          .values({
            email,
            examType: input.examType,
            knownIds: JSON.stringify(initial),
            totalCards: Math.max(
              input.totalCards,
              initial.length,
              ...legacy.map(r => r.totalCards)
            ),
          })
          .onDuplicateKeyUpdate({
            set: { id: sql`${flashcardProgressState.id}` },
          });
        const [state] = await tx
          .select()
          .from(flashcardProgressState)
          .where(
            and(
              eq(flashcardProgressState.email, email),
              eq(flashcardProgressState.examType, input.examType)
            )
          )
          .for("update");
        const [receipt] = await tx
          .select()
          .from(flashcardProgressOperations)
          .where(eq(flashcardProgressOperations.operationId, input.operationId))
          .limit(1)
          .for("update");
        if (receipt) {
          if (
            receipt.email !== email ||
            receipt.examType !== input.examType ||
            receipt.payloadHash !== payloadHash
          )
            throw new TRPCError({
              code: "CONFLICT",
              message: "Save identity does not match this change.",
            });
          return {
            success: true,
            ...inCurrentDeck(input.examType, {
              knownIds: parseIds(state.knownIds),
              totalCards: state.totalCards,
            }),
          };
        }
        const known = new Set(parseIds(state.knownIds));
        for (const change of input.changes)
          change.known ? known.add(change.id) : known.delete(change.id);
        const knownIds = [...known],
          raw = JSON.stringify(knownIds);
        if (known.size > 20000 || Buffer.byteLength(raw) > 200000)
          throw new TRPCError({
            code: "PAYLOAD_TOO_LARGE",
            message: "Flashcard progress exceeds the supported size.",
          });
        const totalCards = Math.max(
          state.totalCards,
          input.totalCards,
          known.size
        );
        await tx
          .insert(flashcardProgressOperations)
          .values({
            operationId: input.operationId,
            email,
            examType: input.examType,
            payloadHash,
          });
        await tx
          .update(flashcardProgressState)
          .set({ knownIds: raw, totalCards })
          .where(eq(flashcardProgressState.id, state.id));
        return { success: true, ...inCurrentDeck(input.examType, { knownIds, totalCards }) };
      });
    }),
  getAllProgress: publicProcedure.query(async ({ ctx }) => {
    assertLearnerStateAllowed(ctx);
    const email = (ctx.user?.email ?? ctx.studentEmail)?.trim().toLowerCase();
    const progress: Record<string, { knownCount: number; totalCards: number }> =
      {};
    if (!email) return { progress };
    const db = await database();
    const legacy = await db
      .select()
      .from(flashcardProgress)
      .where(eq(flashcardProgress.email, email));
    const grouped = new Map<string, Set<string>>();
    for (const row of legacy) {
      const ids = grouped.get(row.examType) ?? new Set<string>();
      parseIds(row.knownIds).forEach(id => ids.add(id));
      grouped.set(row.examType, ids);
      progress[row.examType] = {
        knownCount: ids.size,
        totalCards: Math.max(
          ids.size,
          row.totalCards,
          progress[row.examType]?.totalCards ?? 0
        ),
      };
    }
    for (const row of await db
      .select()
      .from(flashcardProgressState)
      .where(eq(flashcardProgressState.email, email))) {
      const ids = parseIds(row.knownIds);
      grouped.set(row.examType, new Set(ids));
      progress[row.examType] = {
        knownCount: ids.length,
        totalCards: row.totalCards,
      };
    }
    // A practice session only samples the bank. Saved deck sizes (including
    // pre-expansion ones) are not the denominator for whole-course mastery.
    const started = QUEBEC_STUDY_BANKS.filter(bank => Object.hasOwn(progress, bank.courseKey));
    if (started.length) {
      const visible = await db
        .select({ bankKey: questions.bankKey, totalCards: count() })
        .from(questions)
        .where(and(
          inArray(questions.bankKey, started.map(bank => bank.bankKey)),
          eq(questions.isCalc, "no"),
          learnerVisibleQuestionFilter()
        ))
        .groupBy(questions.bankKey);
      const totals = new Map(visible.map(row => [row.bankKey, Number(row.totalCards)]));
      for (const bank of started) {
        const saved = progress[bank.courseKey];
        const total = totals.get(bank.bankKey);
        // Suppress a stale badge if the visible bank cannot back the saved total.
        saved.totalCards = total && total >= saved.knownCount ? total : 0;
      }
    }
    for (const courseKey of ELECTRICIAN_COURSE_KEYS) {
      const savedIds = grouped.get(courseKey);
      if (!savedIds) continue;
      const { knownIds, totalCards } = inCurrentDeck(courseKey, { knownIds: [...savedIds], totalCards: 0 });
      if (knownIds.length) progress[courseKey] = { knownCount: knownIds.length, totalCards };
      else delete progress[courseKey];
    }
    return { progress };
  }),
});

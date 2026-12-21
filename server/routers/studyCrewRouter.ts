import { createHash, createHmac, randomBytes } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { eq } from "drizzle-orm";
import { alias } from "drizzle-orm/mysql-core";
import { z } from "zod";
import { studyCrews as crews, studyCrewMembers as members } from "../../drizzle/studyCrewSchema";
import { identityEmail, resolveVerifiedIdentity } from "../_core/accessService";
import { assertLearnerStateAllowed } from "../_core/assessmentOnlySession";
import { publicProcedure, router } from "../_core/trpc";
import { getDb } from "../db";
import { progressFor, studyWeek, validCompletion, WEEK_MS } from "../studyCrew/weekly";

const crewId = z.number().int().positive();
const actions = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create") }).strict(),
  z.object({ action: z.literal("join"), token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) }).strict(),
  z.object({ action: z.literal("issue"), crewId }).strict(),
  z.object({ action: z.literal("revoke"), crewId }).strict(),
  z.object({ action: z.literal("leave"), crewId }).strict(),
]);
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const unavailable = () => new TRPCError({ code: "SERVICE_UNAVAILABLE", message: "Study crews are unavailable." });
const conflict = () => new TRPCError({ code: "CONFLICT", message: "Refresh your study crew." });
const noInvite = { inviteHash: null, inviteExpiresAt: null };

const learner = publicProcedure.use(async ({ ctx, next }) => {
  ctx.res.setHeader("Cache-Control", "private, no-store");
  assertLearnerStateAllowed(ctx);
  const email = identityEmail(resolveVerifiedIdentity(ctx));
  if (!email) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sign in to study with your crew." });
  const secret = process.env.JWT_SECRET;
  if (!secret?.trim()) throw unavailable();
  const memberKey = createHmac("sha256", secret).update("study-crew:v1:").update(email).digest("hex");
  const db = await getDb();
  if (!db) throw unavailable();
  const result = await next({ ctx: { memberKey, db } });
  // Keep SQL, bindings and private membership keys out of transport errors.
  if (!result.ok && result.error.code === "INTERNAL_SERVER_ERROR") throw unavailable();
  return result;
});

type Database = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

async function myCrewId(db: Database | Tx, key: string) {
  const [row] = await db.select({ id: members.crewId }).from(members).where(eq(members.memberKey, key));
  return row?.id;
}

// Serialize all edits for a crew on its parent row. Re-read the roster under
// lock so concurrent devices cannot count a single member twice.
async function lockCrew(tx: Tx, id: number) {
  const [crew] = await tx.select().from(crews).where(eq(crews.id, id)).for("update");
  if (!crew) throw conflict();
  const roster = await tx.select().from(members).where(eq(members.crewId, id)).for("update");
  return { crew, roster };
}

async function addMember(tx: Tx, memberKey: string, id: number) {
  // The PK enforces one crew even for concurrent joins to different groups.
  try {
    await tx.insert(members).values({ memberKey, crewId: id, joinedAt: Date.now() });
  } catch (error) {
    const cause = error as { code?: string; cause?: { code?: string } };
    // Competing crew inserts can deadlock on InnoDB's roster index before
    // the unique member key reports a duplicate. Both must roll back safely.
    const code = cause.cause?.code ?? cause.code;
    if (code === "ER_DUP_ENTRY" || code === "ER_LOCK_DEADLOCK") throw conflict();
    throw error;
  }
}

export const studyCrewRouter = router({
  status: learner.query(async ({ ctx: { db, memberKey } }) => {
    // One snapshot per refresh. Only return aggregate progress to the browser.
    const viewer = alias(members, "viewer");
    const rows = await db.select({ crew: crews, member: members }).from(viewer)
      .innerJoin(crews, eq(crews.id, viewer.crewId))
      .innerJoin(members, eq(members.crewId, viewer.crewId))
      .where(eq(viewer.memberKey, memberKey));
    if (!rows.length) return null;
    return progressFor(rows[0].crew, rows.map(row => row.member), memberKey, Date.now());
  }),

  change: learner.input(actions).mutation(async ({ ctx: { db, memberKey }, input }): Promise<{ token?: string; expiresAt?: number }> =>
    db.transaction(async tx => {
      if (input.action === "create") {
        const [row] = await tx.insert(crews).values({ ownerKey: memberKey });
        await addMember(tx, memberKey, row.insertId);
        return {};
      }
      if (input.action === "join") {
        const digest = hash(input.token);
        const [crew] = await tx.select().from(crews).where(eq(crews.inviteHash, digest)).for("update");
        if (!crew || !crew.inviteExpiresAt || crew.inviteExpiresAt <= Date.now()) {
          throw new TRPCError({ code: "NOT_FOUND", message: "This invitation is no longer available." });
        }
        const roster = await tx.select().from(members).where(eq(members.crewId, crew.id)).for("update");
        if (roster.some(row => row.memberKey === memberKey)) return {};
        if (roster.length >= 12) throw new TRPCError({ code: "PRECONDITION_FAILED", message: "This crew is full." });
        await addMember(tx, memberKey, crew.id);
        return {};
      }
      // Reject unrelated crew IDs without locking or confirming their existence.
      if (await myCrewId(tx, memberKey) !== input.crewId) {
        throw new TRPCError({ code: "FORBIDDEN", message: "You cannot change this crew." });
      }
      const { crew, roster } = await lockCrew(tx, input.crewId);
      const owner = memberKey === crew.ownerKey;
      if (!roster.some(row => row.memberKey === memberKey) || (!owner && input.action !== "leave")) {
        throw new TRPCError({ code: "FORBIDDEN", message: "You cannot change this crew." });
      }
      if (input.action === "leave") {
        await tx.delete(members).where(eq(members.memberKey, memberKey));
        const next = roster.filter(row => row.memberKey !== memberKey).sort((a, b) => a.joinedAt - b.joinedAt)[0];
        if (!next) await tx.delete(crews).where(eq(crews.id, crew.id));
        else if (owner) await tx.update(crews).set({ ...noInvite, ownerKey: next.memberKey }).where(eq(crews.id, crew.id));
        return {};
      }
      if (input.action === "revoke") {
        await tx.update(crews).set(noInvite).where(eq(crews.id, crew.id));
        return {};
      }
      // Never recover an old URL. Issuing a fresh link revokes any previous one.
      const token = randomBytes(32).toString("base64url");
      const expiresAt = Date.now() + WEEK_MS;
      await tx.update(crews).set({ inviteHash: hash(token), inviteExpiresAt: expiresAt }).where(eq(crews.id, crew.id));
      return { token, expiresAt };
    })
  ),

  complete: learner.input(z.object({
    crewId,
    questionIds: z.array(z.string().min(1).max(128)).length(10),
    answers: z.array(z.number().int().nonnegative()).length(10),
  }).strict()).mutation(async ({ ctx: { db, memberKey }, input }) => {
    const id = await myCrewId(db, memberKey);
    if (input.crewId !== id) return { counted: false };
    return db.transaction(async tx => {
      const { crew, roster } = await lockCrew(tx, id);
      const now = Date.now();
      const status = progressFor(crew, roster, memberKey, now);
      if (!status) return { counted: false };
      if (!validCompletion(input.questionIds, input.answers, now)) {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Open this week’s challenge." });
      }
      const { week } = studyWeek(now);
      if (!status.done) {
        await tx.update(members).set({ completedWeek: week }).where(eq(members.memberKey, memberKey));
        if (!status.earned && status.progress === 1) {
          await tx.update(crews).set({ lastEarnedWeek: week, streak: status.streak + 1 }).where(eq(crews.id, id));
        }
      }
      return { counted: true };
    });
  }),
});

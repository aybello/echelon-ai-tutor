import { createHash } from "node:crypto";
import { and, desc, eq, gt, isNull, ne, or } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { mockHandoffs } from "../drizzle/schema";
import { getDb } from "./db";
import { sweepExpiredHandoffs } from "./mockHandoffRetention";

type Row = typeof mockHandoffs.$inferSelect;
type Update = Partial<Pick<Row, "receipt" | "savedAt" | "device" | "progress">>;
type SignedId = { jti: string; deadline: number; sub: string };
type Progress = { pos: number; answers: (number | null)[] };
const source = "source";
const final = z
  .object({
    digest: z.string().length(64),
    accepted: z.number().int().positive(),
  })
  .strict();
const draft = z
  .object({
    pos: z.number().int().min(0).max(124),
    answers: z
      .array(z.number().int().min(0).max(3).nullable())
      .min(50)
      .max(125),
    sender: z.string(),
  })
  .strict();

function conflict(): never {
  throw new TRPCError({
    code: "CONFLICT",
    message: "This mock moved or ended. Check the receiving device.",
  });
}

async function database() {
  const db = await getDb();
  if (!db)
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: "Mock storage unavailable.",
    });
  return db;
}

type Selector = { id: string } | { receiver: string };
type Change<T> = (row: Row) => Promise<{ value: T; update?: Update }>;

// Database boundary for the signed course driver. Every transferable attempt
// has a row before issuance, so contenders always serialize on an existing PK.
export interface SignedHandoffStore {
  available(): Promise<boolean>;
  insert(row: Row): Promise<void>;
  locked<T>(scope: string, selector: Selector, apply: Change<T>): Promise<T>;
}

const dbStore: SignedHandoffStore = {
  async available() {
    try {
      const db = await database();
      await db
        .select({ id: mockHandoffs.sessionId })
        .from(mockHandoffs)
        .limit(0);
      return true;
    } catch {
      return false;
    }
  },
  async insert(row) {
    const db = await database();
    await sweepExpiredHandoffs(db);
    await db.insert(mockHandoffs).values(row);
  },
  async locked(scope, selector, apply) {
    const db = await database();
    return db.transaction(async tx => {
      const [row] = await tx
        .select()
        .from(mockHandoffs)
        .where(
          and(
            eq(mockHandoffs.scope, scope),
            "id" in selector
              ? eq(mockHandoffs.sessionId, selector.id)
              : and(
                  gt(mockHandoffs.expiresAt, Date.now()),
                  ne(mockHandoffs.receipt, ""),
                  or(
                    isNull(mockHandoffs.device),
                    eq(mockHandoffs.device, selector.receiver)
                  )
                )
          )
        )
        .orderBy(
          desc(mockHandoffs.device),
          desc(mockHandoffs.savedAt),
          desc(mockHandoffs.sessionId)
        )
        .limit(1)
        .for("update");
      if (!row) {
        if ("receiver" in selector)
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "No saved mock for this grade.",
          });
        conflict();
      }
      const { value, update } = await apply(row);
      if (update)
        await tx
          .update(mockHandoffs)
          .set(update)
          .where(eq(mockHandoffs.sessionId, row.sessionId));
      return value;
    });
  },
};

export function signedHandoff(
  issuer: string,
  version: string,
  store: SignedHandoffStore = dbStore
) {
  // A grade-specific issuer already binds the edition and mock version.
  const scope = (owner: string) =>
    createHash("sha256")
      .update(JSON.stringify(["signed-ww:v1", issuer, version, owner]))
      .digest("hex");
  function assertCurrent(row: Row, c: SignedId) {
    if (
      row.sessionId !== c.jti ||
      row.scope !== scope(c.sub) ||
      row.expiresAt !== c.deadline * 1000 ||
      Date.now() >= row.expiresAt
    )
      conflict();
  }
  return {
    available: () => store.available(),
    async register(c: SignedId) {
      await store.insert({
        sessionId: c.jti,
        scope: scope(c.sub),
        expiresAt: c.deadline * 1000,
        savedAt: Date.now(),
        device: source,
        receipt: "",
        progress: "",
      });
    },
    async save(
      c: SignedId,
      ticket: string,
      progress: Progress,
      device = source
    ) {
      return store.locked(scope(c.sub), { id: c.jti }, async row => {
        assertCurrent(row, c);
        const payload = JSON.stringify({
          pos: progress.pos,
          answers: progress.answers,
          sender: device,
        });
        if (row.device === null) {
          if (
            row.receipt !== ticket ||
            draft.parse(JSON.parse(row.progress)).sender !== device
          )
            conflict();
          if (row.progress === payload) return { value: true };
        } else if (row.device !== device || (row.progress && !row.receipt))
          conflict();
        return {
          value: true,
          update: {
            device: null,
            savedAt: Date.now(),
            receipt: ticket,
            progress: payload,
          },
        };
      });
    },
    async claim<T>(
      owner: string,
      device: string,
      verify: (
        ticket: string,
        progress: Progress
      ) => Promise<{ c: SignedId; active: T }>
    ) {
      return store.locked(scope(owner), { receiver: device }, async row => {
        if (!row.receipt || (row.device !== null && row.device !== device))
          conflict();
        const { pos, answers, sender } = draft.parse(JSON.parse(row.progress));
        if (device === sender) conflict();
        const { c, active } = await verify(row.receipt, { pos, answers });
        assertCurrent(row, c);
        return { value: { active, pos, answers }, update: { device } };
      });
    },
    async check(c: SignedId, device = source) {
      return store.locked(scope(c.sub), { id: c.jti }, async row => {
        assertCurrent(row, c);
        if (row.device !== device) conflict();
        return {
          value:
            !row.receipt && !!row.progress
              ? ("sealed" as const)
              : ("active" as const),
        };
      });
    },
    async seal(c: SignedId, digest: string, device = source) {
      return store.locked(scope(c.sub), { id: c.jti }, async row => {
        assertCurrent(row, c);
        if (row.device !== device) conflict();
        if (row.progress && !row.receipt) {
          const saved = final.parse(JSON.parse(row.progress));
          if (saved.digest !== digest) conflict();
          return { value: saved.accepted };
        }
        // Drop the attempt and selections. Keep only a first-submission latch
        // through the deadline. An identical retry can recreate its receipt.
        const accepted = Math.floor(Date.now() / 1000);
        if (accepted >= c.deadline) conflict();
        return {
          value: accepted,
          update: {
            receipt: "",
            progress: JSON.stringify({ digest, accepted }),
          },
        };
      });
    },
  };
}

export type SignedHandoff = ReturnType<typeof signedHandoff>;

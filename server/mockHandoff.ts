import { createHash } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, gt, isNull, lt, or } from "drizzle-orm";
import { z } from "zod";
import { examResults, mockHandoffs } from "../drizzle/schema";
import { getDb } from "./db";
import {
  activeMockQuestion,
  issuedMockQuestions,
  verifyMockSession,
  MOCK_SUBMISSION_GRACE_MS,
  type MockManifest,
} from "./mockExamSession";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
const position = z.number().int().min(0).max(119);
export const mockProgress = z
  .object({
    selected: z
      .array(z.number().int().min(0).max(3).nullable())
      .min(1)
      .max(120),
    flagged: z.array(position).max(120),
    currentIdx: position,
  })
  .strict();
const base = {
  courseKey: z.string().min(1).max(64),
  accessToken: z.string().max(8192).optional(),
  studyState: z
    .string()
    .regex(/^[A-Z]{2}$/)
    .optional(),
  municipalGrade: z.string().max(32).optional(),
  extendedPractice: z.literal(true).optional(),
};
export const transferInput = z.discriminatedUnion("action", [
  z
    .object({
      ...base,
      action: z.literal("save"),
      device: z.string().uuid().optional(),
      sessionToken: z.string().min(1).max(64000),
      progress: mockProgress,
    })
    .strict(),
  z
    .object({ ...base, action: z.literal("resume"), device: z.string().uuid() })
    .strict(),
]);

// Once enabled on an issued receipt, the submission guard stays mandatory.
// Old releases and databases awaiting the additive migration remain usable.
export async function canTransferMock() {
  try {
    const db = await getDb();
    if (!db) return false;
    await db
      .select({ sessionId: mockHandoffs.sessionId })
      .from(mockHandoffs)
      .limit(0);
    return true;
  } catch {
    return false;
  }
}

export function transferForm(
  courseKey: string,
  studyState?: string,
  grade?: string,
  extended = false
) {
  return JSON.stringify([courseKey, studyState ?? "", grade ?? "", extended]);
}

function conflict(): never {
  throw new TRPCError({
    code: "CONFLICT",
    message:
      "This attempt has moved or ended. Open the same mock on the receiving device.",
  });
}
export function unpackTransfer(
  owner: string,
  form: string,
  receipt: string,
  progress: unknown,
  now = Date.now()
) {
  const manifest = verifyMockSession(receipt, owner);
  const saved = mockProgress.parse(progress);
  if (
    manifest.transferForm !== form ||
    manifest.preview ||
    manifest.deadline <= now
  )
    conflict();
  const snapshot = issuedMockQuestions(manifest);
  if (
    !snapshot ||
    snapshot.length !== saved.selected.length ||
    saved.currentIdx >= snapshot.length ||
    saved.flagged.some(idx => idx >= snapshot.length) ||
    new Set(saved.flagged).size !== saved.flagged.length ||
    saved.selected.some(
      (value, i) => value !== null && value >= snapshot[i].options.length
    )
  )
    conflict();
  return {
    sessionId: manifest.sessionId,
    token: receipt,
    deadline: manifest.deadline,
    examType: manifest.examType,
    duration: (manifest.deadline - manifest.startedAt) / 1000,
    municipalGrade: manifest.municipalGrade,
    delawareThreshold: manifest.delawareThreshold,
    progress: saved,
    uses2025Blueprint: manifest.uses2025Blueprint,
    generalPractice: manifest.generalPractice,
    questions: snapshot.map(q =>
      activeMockQuestion({ ...q, id: q.questionNum })
    ),
  };
}

export function assertDevice(
  row: { device: string | null } | undefined,
  device?: string
) {
  // A null row device means the operator has explicitly left the first device.
  if (row ? !row.device || row.device !== device : !!device) conflict();
}

async function lockSession(tx: Tx, sessionId: string) {
  const [row] = await tx
    .select()
    .from(mockHandoffs)
    .where(eq(mockHandoffs.sessionId, sessionId))
    .for("update");
  return row;
}
async function rejectSubmitted(tx: Tx, sessionId: string) {
  const [existing] = await tx
    .select({ id: examResults.sessionId })
    .from(examResults)
    .where(eq(examResults.sessionId, sessionId))
    .for("update");
  if (existing) conflict();
}

// Runs inside the transaction writing the unique result. No draft removal on a failed submit.
export async function closeTransfer(
  tx: Tx,
  manifest: MockManifest,
  device?: string
) {
  const row = await lockSession(tx, manifest.sessionId);
  assertDevice(row, device);
  if (row)
    await tx
      .delete(mockHandoffs)
      .where(eq(mockHandoffs.sessionId, manifest.sessionId));
}

export async function moveMock(
  owner: string,
  input: z.infer<typeof transferInput>
) {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "SERVICE_UNAVAILABLE" });
  const form = transferForm(
    input.courseKey,
    input.studyState,
    input.municipalGrade,
    input.extendedPractice
  );
  const scope = createHash("sha256")
    .update(JSON.stringify([owner, form]))
    .digest("hex");
  const now = Date.now();
  await db
    .delete(mockHandoffs)
    .where(lt(mockHandoffs.expiresAt, now - MOCK_SUBMISSION_GRACE_MS))
    .limit(100);
  if (input.action === "save") {
    const saved = unpackTransfer(
      owner,
      form,
      input.sessionToken,
      input.progress
    );
    return db.transaction(async tx => {
      const row = await lockSession(tx, saved.sessionId);
      await rejectSubmitted(tx, saved.sessionId);
      const values = {
        scope,
        sessionId: saved.sessionId,
        savedAt: now,
        expiresAt: saved.deadline,
        receipt: saved.token,
        progress: JSON.stringify(saved.progress),
        device: null,
      };
      if (
        row?.device === null &&
        row.progress === values.progress &&
        row.receipt === saved.token
      )
        return { action: "saved" as const };
      assertDevice(row, input.device);
      if (saved.deadline <= Date.now()) conflict();
      if (row)
        await tx
          .update(mockHandoffs)
          .set(values)
          .where(eq(mockHandoffs.sessionId, row.sessionId));
      else await tx.insert(mockHandoffs).values(values);
      return { action: "saved" as const };
    });
  }
  return db.transaction(async tx => {
    // Retrying a lost response on the same tab is safe. A second device cannot claim it again.
    const [row] = await tx
      .select()
      .from(mockHandoffs)
      .where(
        and(
          eq(mockHandoffs.scope, scope),
          gt(mockHandoffs.expiresAt, now),
          or(isNull(mockHandoffs.device), eq(mockHandoffs.device, input.device))
        )
      )
      .orderBy(desc(mockHandoffs.savedAt))
      .limit(1)
      .for("update");
    if (!row)
      throw new TRPCError({
        code: "NOT_FOUND",
        message:
          "No unexpired transfer for this exam. Choose Save and switch device on the first device.",
      });
    await rejectSubmitted(tx, row.sessionId);
    const saved = unpackTransfer(
      owner,
      form,
      row.receipt,
      JSON.parse(row.progress)
    );
    if (saved.sessionId !== row.sessionId) conflict();
    await tx
      .update(mockHandoffs)
      .set({ device: input.device })
      .where(eq(mockHandoffs.sessionId, row.sessionId));
    return { action: "resumed" as const, ...saved };
  });
}

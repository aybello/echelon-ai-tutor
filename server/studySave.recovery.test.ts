import { createHmac, randomUUID } from "node:crypto";
import { MySqlDialect } from "drizzle-orm/mysql-core";
import { beforeEach, expect, it, vi } from "vitest";
import {
  commandRunHistory, interactiveDailyActivity, studySaveReceipts,
} from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { saveResults } from "./interactiveProgress";
import { interactiveRouter } from "./routers/interactiveRouter";
import { getInteractiveContentEngine } from "./interactiveContent/engine/loader";
import { incidentCommandRouter } from "./routers/incidentCommandRouter";
import { flashcardRouter } from "./routers/flashcardRouter";
import { trackEvent } from "./analytics";
import { invokeGPT56 } from "./_core/openaiResponses";

vi.mock("./interactiveContent/engine/loader", () => ({ getInteractiveContentEngine: vi.fn() }));
vi.mock("./_core/env", () => ({ ENV: { cookieSecret: "test-study-save" } }));
vi.mock("./db", () => ({ getDb: vi.fn() }));
vi.mock("./analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("./_core/openaiResponses", () => ({ invokeGPT56: vi.fn() }));

const notices = new Map<string, typeof studySaveReceipts.$inferInsert>();
const history: Record<string, unknown>[] = [];
const daily: Record<string, unknown>[] = [];
const itemUpdate = vi.fn();
const dialect = new MySqlDialect();
let failHistory = false;

beforeEach(() => {
  vi.clearAllMocks();
  history.length = daily.length = 0;
  notices.clear();
  failHistory = false;
  vi.mocked(invokeGPT56).mockImplementation(async () => JSON.stringify({
    summary: "Review " + vi.mocked(invokeGPT56).mock.calls.length,
    strengths: ["A", "B"], improvements: ["C", "D"], nextDrill: "E", grounded: true, violations: [],
  }));
  // Model the receipt's unique constraint and atomic publication. No MySQL
  // connection, analytics, tutor provider or learner data.
  const db = {
    select: () => ({ from: (table: unknown) => ({ where: (condition: never) => ({
      limit: async () => {
        expect(table).toBe(studySaveReceipts);
        const [id] = dialect.sqlToQuery(condition).params;
        return [notices.get(id as string)];
      },
    }) }) }),
    transaction: async (write: (tx: unknown) => Promise<void>) => {
      let claimed: string | undefined;
      try {
        await write({
          execute: itemUpdate,
          insert: (table: unknown) => ({
            values: (row: Record<string, unknown>) => {
              if (table === studySaveReceipts) {
                const receipt = row as typeof studySaveReceipts.$inferInsert;
                if (notices.has(receipt.operationId)) throw new Error("Duplicate");
                claimed = receipt.operationId;
                notices.set(claimed, receipt);
              } else if (table === commandRunHistory) {
                if (failHistory) throw new Error("History unavailable");
                history.push(row);
              } else if (table === interactiveDailyActivity) {
                return { onDuplicateKeyUpdate: async () => { daily.push(row); } };
              } else throw new Error("Unexpected insert");
            },
          }),
        });
      } catch (error) {
        if (claimed) notices.delete(claimed);
        throw error;
      }
    },
  };
  vi.mocked(getDb).mockResolvedValue(db as never);
});

const caller = (id?: number) => incidentCommandRouter.createCaller({
  user: id ? { id, email: "operator@example.invalid" } : null,
  studentEmail: null, req: { headers: {} }, res: {},
} as TrpcContext);
const run = {
  scenarioId: "cedar-ridge-storm", guestId: "anonymous-command-visitor-123", elapsedSeconds: 180,
  decisions: [
    { stepId: "source-shift", choiceId: "verify-optimize" },
    { stepId: "filter-breakthrough", choiceId: "isolate-filter" },
    { stepId: "disinfection-risk", choiceId: "ct-verify" },
    { stepId: "confirmation", choiceId: "escalate-document" },
    { stepId: "stabilize-controlled", choiceId: "recovery-gate" },
  ],
};

it.each([undefined, 731])("returns the original Command review once for owner %s", async id => {
  const player = caller(id);
  const payload = { ...run, runId: randomUUID() };
  const original = await player.debrief(payload);
  expect(original.runSaved).toBe(true);
  expect(await player.debrief(payload)).toEqual(original);
  expect(invokeGPT56).toHaveBeenCalledTimes(2); // one generation and one verification
  expect(history).toHaveLength(1);
  expect(history[0].userId).toBe(id ?? null);
  expect(trackEvent).toHaveBeenCalledTimes(1);
  await expect(player.debrief({ ...payload, elapsedSeconds: 200 })).rejects.toMatchObject({ code: "CONFLICT" });
  await expect(caller(732).debrief(payload)).rejects.toMatchObject({ code: "CONFLICT" });
  if (!id) await expect(player.debrief({ ...payload, guestId: "other-command-visitor-321" }))
    .rejects.toMatchObject({ code: "CONFLICT" });
  await player.debrief({ ...payload, runId: randomUUID() });
  expect(history).toHaveLength(2);
  expect(trackEvent).toHaveBeenCalledTimes(2);
});

it("allows a retry after rollback and returns one winning review on concurrent saves", async () => {
  const player = caller(731);
  const payload = { ...run, runId: randomUUID() };
  failHistory = true;
  await expect(player.debrief(payload)).rejects.toThrow("History unavailable");
  expect(notices.size).toBe(0);
  expect(trackEvent).not.toHaveBeenCalled();
  failHistory = false;
  const [a, b] = await Promise.all([player.debrief(payload), player.debrief(payload)]);
  expect(a).toEqual(b);
  expect(history).toHaveLength(1);
  expect(trackEvent).toHaveBeenCalledTimes(1);
});

it("counts one retried classic game batch once and rejects changed owner and payload", async () => {
  const answers = [{ itemId: "1", mode: "rapid-swipe" as const, correct: true }];
  const operation = randomUUID();
  const submit = (owner = "user:1", course = "oit", id = operation) =>
    saveResults(owner, course, answers, "2026-11-15", new Date(), {
      operationId: id, results: answers, localDate: "2026-11-15",
    });
  expect(await submit()).toEqual({ saved: 1 });
  expect(await submit()).toEqual({ saved: 1 });
  await expect(submit("user:2")).rejects.toMatchObject({ code: "CONFLICT" });
  await expect(submit("user:1", "class1-water")).rejects.toMatchObject({ code: "CONFLICT" });
  expect(itemUpdate).toHaveBeenCalledTimes(1);
  expect(daily).toHaveLength(1);
  await submit("user:1", "oit", randomUUID());
  expect(daily).toHaveLength(2);
});

it("rejects reads and pending flashcard operations for a different account before storage", async () => {
  const cards = flashcardRouter.createCaller({
    user: null, studentEmail: "new@example.invalid", req: { headers: {} }, res: {},
  } as TrpcContext);
  const deck = { examType: "class1-water", expectedEmail: "previous@example.invalid" };
  await expect(cards.getProgress(deck)).rejects.toMatchObject({ code: "CONFLICT" });
  await expect(cards.updateProgress({
    ...deck, operationId: randomUUID(), changes: [{ id: "1", known: true }], totalCards: 3,
  })).rejects.toMatchObject({ code: "CONFLICT" });
  expect(getDb).not.toHaveBeenCalled();
});

it.each([0, 1, 2])("replays the original count of %i after a date and inventory change", async saved => {
  vi.stubEnv("INTERACTIVE_SAVED_PROGRESS_ENABLED", "true");
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(new Date("2026-11-15T12:00:00Z"));
    const games = interactiveRouter.createCaller({
      user: { id: 123 }, studentEmail: null, req: { headers: {} }, res: { setHeader: vi.fn() },
    } as unknown as TrpcContext);
    const batch = {
      courseKey: "oit", operationId: randomUUID(), localDate: "2026-11-15",
      expectedIdentity: createHmac("sha256", "test-study-save").update("interactive-progress:v1:user:123").digest("hex"),
      results: ["a-1", "a-2"].map(itemId => ({ itemId, mode: "rapid-swipe" as const, correct: true })),
    };
    const inventory = new Map(batch.results.slice(0, saved).map(item => [item.itemId, item.mode]));
    vi.mocked(getInteractiveContentEngine).mockReturnValue({ knownItems: () => inventory } as never);
    const original = await games.recordResults(batch);
    expect(original).toEqual({ stored: true, saved, ignored: 2 - saved });
    vi.setSystemTime(new Date("2026-11-18T12:00:00Z"));
    inventory.clear();
    expect(await games.recordResults(batch)).toEqual(original);
    for (const item of batch.results) inventory.set(item.itemId, item.mode);
    expect(await games.recordResults(batch)).toEqual(original);
    expect(await games.recordResults({ ...batch, localDate: "2026-11-18" })).toMatchObject({ stored: false });
    expect(itemUpdate).toHaveBeenCalledTimes(saved);
    expect(daily).toEqual(saved ? [expect.objectContaining({ activityDate: "2026-11-15", answered: saved })] : []);
  } finally {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  }
});

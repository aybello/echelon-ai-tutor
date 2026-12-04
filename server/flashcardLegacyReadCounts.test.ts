import { describe, expect, it, vi } from "vitest";
import { flashcardProgress, flashcardProgressState } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { flashcardRouter } from "./routers/flashcardRouter";

vi.mock("./db", () => ({ getDb: vi.fn() }));
const examType = "class1-water";
const caller = flashcardRouter.createCaller({ user: null, studentEmail: "cards@example.invalid", req: { headers: {} }, res: {} } as TrpcContext);
const row = (knownIds: (string | number)[], totalCards: number) => ({ examType, knownIds: JSON.stringify(knownIds), totalCards });

// Only SELECT is available; a read attempting to seed or reconcile the database fails.
function useProgress(legacy: ReturnType<typeof row>[], current: ReturnType<typeof row>[] = []) {
  vi.mocked(getDb).mockResolvedValue({ select: () => ({ from(table: unknown) {
    if (table !== flashcardProgress && table !== flashcardProgressState) throw new Error("Unexpected table");
    const rows = table === flashcardProgress ? legacy : current;
    return { where: () => Object.assign(Promise.resolve(rows), { limit: (n: number) => Promise.resolve(rows.slice(0, n)) }) };
  } }) } as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
}

describe("legacy sampled flashcard reads", () => {
  it.each([
    { label: "disjoint", legacy: [row([11], 1), row([22], 1)], expected: ["11", "22"], totalCards: 2 },
    { label: "overlapping", legacy: [row([11], 1), row(["11"], 1)], expected: ["11"], totalCards: 1 },
    { label: "larger historical total", legacy: [row([11], 17), row([22], 1)], expected: ["11", "22"], totalCards: 17 },
  ])("keeps both read views consistent for $label samples", async ({ legacy, expected, totalCards }) => {
    useProgress(legacy);
    expect.soft(await caller.getProgress({ examType })).toEqual({ knownIds: expected, totalCards });
    expect.soft(await caller.getAllProgress()).toEqual({ progress: { [examType]: { knownCount: expected.length, totalCards } } });
  });

  it("does not merge historical IDs back into an existing current state", async () => {
    useProgress([row([11], 50), row([22], 1)], [row([22], 3)]);
    expect(await caller.getProgress({ examType })).toEqual({ knownIds: ["22"], totalCards: 3 });
    expect(await caller.getAllProgress()).toEqual({ progress: { [examType]: { knownCount: 1, totalCards: 3 } } });
  });

  it("does not synthesize a course when the learner has no history", async () => {
    useProgress([]);
    expect(await caller.getProgress({ examType })).toEqual({ knownIds: [], totalCards: 0 });
    expect(await caller.getAllProgress()).toEqual({ progress: {} });
  });
});

import { describe, expect, it, vi } from "vitest";
import { flashcardProgress, flashcardProgressState, questions } from "../drizzle/schema";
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

it("uses all visible Québec concepts for the account badge when a smaller deck was mastered", async () => {
  const saved = { ...row([1, 7], 2), examType: "qc-opa" };
  const source = vi.fn();
  vi.mocked(getDb).mockResolvedValue({ select: () => ({ from(table: unknown) {
    source(table);
    if (table === flashcardProgress) return { where: async () => [] };
    if (table === flashcardProgressState) return { where: async () => [saved, row([3], 12)] };
    if (table !== questions) throw new Error("Unexpected table");
    return { where: () => ({ groupBy: async () => [{ bankKey: "qc-opa-aqueduc", totalCards: "350" }] }) };
  } }) } as unknown as NonNullable<Awaited<ReturnType<typeof getDb>>>);
  expect((await caller.getAllProgress()).progress).toEqual({
    "qc-opa": { knownCount: 2, totalCards: 350 },
    "class1-water": { knownCount: 1, totalCards: 12 },
  });
  expect(source).toHaveBeenCalledTimes(3);
});

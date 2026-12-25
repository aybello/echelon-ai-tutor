import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TrpcContext } from "./_core/context";
import { incidentCommandRouter } from "./routers/incidentCommandRouter";

const mock = vi.hoisted(() => {
  const limit = vi.fn(async (_n: number) => [
    {
      userId: 731,
      userName: "Example Operator",
      bestScore: "98",
      totalRuns: "3",
    },
    { userId: 492, userName: null, bestScore: 90, totalRuns: 1 },
  ]);
  const select = vi.fn((_fields: object) => ({
    from: () => ({
      where: () => ({ groupBy: () => ({ orderBy: () => ({ limit }) }) }),
    }),
  }));
  return { limit, select, getDb: vi.fn(async () => ({ select })) };
});

vi.mock("./db", () => ({ getDb: mock.getDb }));

function caller(session: Partial<TrpcContext>) {
  return incidentCommandRouter.createCaller({
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: {} as TrpcContext["res"],
    user: null,
    studentEmail: null,
    ...session,
  });
}

describe("Command leaderboard privacy", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  it("does not query score history on a guest request", async () => {
    await expect(caller({}).getLeaderboard()).resolves.toEqual([]);
    expect(mock.getDb).not.toHaveBeenCalled();
  });

  it.each([
    { studentEmail: "learner@example.test" },
    { user: { id: 731, email: "learner@example.test" } as TrpcContext["user"] },
  ])(
    "returns only rank, score and run count to verified operators",
    async session => {
      await expect(caller(session).getLeaderboard()).resolves.toEqual([
        { rank: 1, bestScore: 98, totalRuns: 3 },
        { rank: 2, bestScore: 90, totalRuns: 1 },
      ]);
      expect(Object.keys(mock.select.mock.calls[0][0]).sort()).toEqual([
        "bestScore",
        "totalRuns",
      ]);
      expect(mock.limit).toHaveBeenCalledWith(20);
    }
  );
});

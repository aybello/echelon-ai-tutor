import { describe, it, expect, vi, afterEach } from "vitest";
import { getCourseByKey } from "../../shared/courseRegistry";
import { US_TEAM_LIBRARY } from "../../shared/usTeamLibrary";
import { wastewaterVersion } from "../../shared/wastewaterPaths";
import { currentUsTeamKeys, MINIMUM_LIVE_QUESTION_COUNT } from "../commercialAvailability";
import { usTeamRouter, usTeamSite } from "../routers/usTeamRouter";
import type { TrpcContext } from "../_core/context";

const database = vi.hoisted(() => ({ rows: vi.fn() }));
vi.mock("../db", () => ({
  getDb: async () => ({
    select: () => ({ from: () => ({ where: () => ({ groupBy: database.rows }) }) }),
  }),
}));
vi.mock("../commercialAvailability", async original => ({
  ...await original<typeof import("../commercialAvailability")>(),
  US_TEAM_COMMERCE_ENABLED: true,
  US_TEAM_FLEX_ENABLED: true,
  US_TEAM_SIX_MONTH_ENABLED: true,
  US_TEAM_TAX_POLICY: "stripe-automatic",
}));

afterEach(() => { vi.unstubAllEnvs(); });

describe("US employer inventory", () => {
  it("advertises only complete streams and rechecks live inventory on the assigned key", async () => {
    const counts = US_TEAM_LIBRARY["all-access"].map(key => ({
      bankKey: getCourseByKey(key)!.questionBankKey, questionCount: MINIMUM_LIVE_QUESTION_COUNT,
    }));
    database.rows.mockResolvedValue(counts);
    vi.stubEnv("US_WASTEWATER_RELEASE", wastewaterVersion);
    const ctx = { user: null, studentEmail: null, req: { headers: { host: "echelonpass.com" } },
      res: { setHeader: vi.fn() } } as unknown as TrpcContext;
    const buyer = usTeamRouter.createCaller(ctx);
    const complete = await buyer.offer();
    expect(complete?.tiers).toEqual(Object.keys(US_TEAM_LIBRARY));
    expect(complete?.sixMonth).toBe(true);
    expect(complete?.flex).toHaveLength(155);
    const db = (await (await import("../db")).getDb())!;
    const ny = "ny-water-treatment";
    expect(await currentUsTeamKeys("stream-water", db)).toContain(ny);
    counts.find(c => c.bankKey === getCourseByKey(ny)!.questionBankKey)!.questionCount--;
    expect(await currentUsTeamKeys("stream-water", db)).not.toContain(ny);
    const partial = await buyer.offer();
    expect(partial?.tiers).toEqual(["stream-wastewater", "stream-water-dist", "stream-wastewater-coll"]);
    expect(partial?.sixMonth).toBe(false);
    expect(partial?.flex).toHaveLength(154);
    expect(partial?.flex.map(line => line.courseKey)).not.toContain(ny);
    vi.stubEnv("US_WASTEWATER_RELEASE", "unapproved");
    expect((await buyer.offer())?.tiers).toEqual(["stream-water-dist"]);
    expect(await currentUsTeamKeys("class1", db)).toEqual([]);
  });
});


it("uses a verified US origin for Teams behind the production gateway", () => {
  const deployment = "https://echeloninstitute.ca";
  const origin = "https://echelonpass.com";
  const host = "internal-service:3000";
  expect(usTeamSite({ host, origin }, deployment)).toBe(true);
  expect(usTeamSite({ host: "echelonpass.com" })).toBe(true);
  expect(usTeamSite({ host, origin })).toBe(false);
  expect(usTeamSite({ host, origin }, "https://preview.example.test")).toBe(false);
  expect(usTeamSite({ host }, deployment)).toBe(false);
  expect(usTeamSite({ host, origin: deployment }, deployment)).toBe(false);
  expect(usTeamSite({ host: "echeloninstitute.ca", origin }, deployment)).toBe(false);
  expect(usTeamSite({ host: "echelonpass.com", origin: deployment }, deployment)).toBe(false);
});

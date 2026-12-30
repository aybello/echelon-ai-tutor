import { beforeEach, describe, expect, it, vi } from "vitest";

const { getDb, entitlements } = vi.hoisted(() => ({ getDb: vi.fn(), entitlements: vi.fn() }));
vi.mock("./db", () => ({ getDb }));
vi.mock("./_core/accessService", async importOriginal => ({
  ...await importOriginal<typeof import("./_core/accessService")>(), getEntitlementsForIdentity: entitlements,
}));

import { listPassTerms, summarizePassTerms } from "./passTerms";

const now = new Date("2026-12-29T12:00:00Z");
const day = 24 * 60 * 60 * 1000;
const row = (productKey: string, daysFromNow: number | null, extra: Partial<{ status: string | null; refundedAt: Date | null }> = {}) => ({
  productKey,
  status: "active" as string | null,
  refundedAt: null as Date | null,
  accessExpiresAt: daysFromNow === null ? null : new Date(now.getTime() + daysFromNow * day),
  ...extra,
});

describe("summarizePassTerms", () => {
  it("reports the end date of an active pass and of one that has ended", () => {
    const terms = summarizePassTerms([row("class1-water", 20), row("oit", -5)], now);
    expect(terms).toEqual([
      { productKey: "class1-water", endsAt: new Date(now.getTime() + 20 * day), state: "active" },
      { productKey: "oit", endsAt: new Date(now.getTime() - 5 * day), state: "ended" },
    ]);
  });

  it("lets a later purchase of the same course replace an ended term", () => {
    expect(summarizePassTerms([row("oit", -400), row("oit", 300), row("oit", -30)], now))
      .toEqual([{ productKey: "oit", endsAt: new Date(now.getTime() + 300 * day), state: "active" }]);
  });

  it("treats a pass sold without an end date as active with no date", () => {
    expect(summarizePassTerms([row("oit", -10), row("oit", null), row("oit", 50)], now))
      .toEqual([{ productKey: "oit", endsAt: null, state: "active" }]);
  });

  it("never lists refunded, disputed or unknown purchases", () => {
    expect(summarizePassTerms([
      row("oit", -5, { refundedAt: new Date(now.getTime() - 2 * day) }),
      row("class1-water", -5, { status: "refunded" }),
      row("class2-water", 30, { status: "disputed" }),
      row("not-a-real-product", 30),
    ], now)).toEqual([]);
  });

  it("counts a missing status as active, as access does", () => {
    expect(summarizePassTerms([row("oit", 3, { status: null })], now)).toHaveLength(1);
  });

  it("ends a pass at the exact moment access stops", () => {
    expect(summarizePassTerms([row("oit", 0)], now)[0].state).toBe("ended");
  });
});

describe("listPassTerms", () => {
  const otp = { type: "otp", email: "learner@echelon.test" } as const;
  const oauth = { type: "oauth", userId: 7, email: "learner@echelon.test", user: { id: 7, email: "learner@echelon.test" } } as const;
  const withPurchases = (rows: unknown[]) => getDb.mockResolvedValue({ select: () => ({ from: () => ({ where: async () => rows }) }) } as never);
  beforeEach(() => { getDb.mockReset().mockResolvedValue(null as never); entitlements.mockReset(); });

  it("has nothing for a visitor, and reads nothing", async () => {
    expect(await listPassTerms({ type: "anonymous" })).toEqual({ learner: null, passes: [], openCourses: [], sharedCourses: [] });
    expect(getDb).not.toHaveBeenCalled();
    expect(entitlements).not.toHaveBeenCalled();
  });

  it("names whose answer it is, with a full sign-in ahead of an emailed code", async () => {
    expect((await listPassTerms(otp)).learner).toBe("email:learner@echelon.test");
    expect((await listPassTerms(oauth)).learner).toBe("user:7");
  });

  it("does not resolve access for a learner who bought nothing", async () => {
    withPurchases([]);
    expect(await listPassTerms(otp)).toMatchObject({ passes: [], openCourses: [] });
    expect(entitlements).not.toHaveBeenCalled();
  });

  it("returns the complete list of open courses with the passes, and marks those a team opens", async () => {
    withPurchases([row("class1-water", -100)]);
    entitlements.mockResolvedValue({ unlockedExamTypes: ["class1-water", "oit"], sharedExamTypes: ["class1-water"] });
    expect(await listPassTerms(oauth)).toMatchObject({
      passes: [{ productKey: "class1-water", state: "ended" }], openCourses: ["class1-water", "oit"], sharedCourses: ["class1-water"],
    });
    expect(entitlements).toHaveBeenCalledWith(oauth);
  });

  it("shows the course closed again once the team seat ends", async () => {
    withPurchases([row("class1-water", -100)]);
    entitlements.mockResolvedValue({ unlockedExamTypes: [] });
    expect(await listPassTerms(otp)).toMatchObject({ passes: [{ state: "ended" }], openCourses: [], sharedCourses: [] });
  });
});

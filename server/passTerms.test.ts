import { describe, expect, it, vi } from "vitest";

const getDb = vi.hoisted(() => vi.fn(async () => null));
vi.mock("./db", () => ({ getDb }));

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
  it("has nothing for a caller without a verified email, and reads nothing", async () => {
    expect(await listPassTerms(null)).toEqual([]);
    expect(await listPassTerms(undefined)).toEqual([]);
    expect(await listPassTerms("")).toEqual([]);
    expect(getDb).not.toHaveBeenCalled();
  });

  it("has nothing while the database is unavailable", async () => {
    expect(await listPassTerms("learner@example.test")).toEqual([]);
    expect(getDb).toHaveBeenCalledTimes(1);
  });
});

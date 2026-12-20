import { afterEach, describe, expect, it, vi } from "vitest";
import { chooseIds, defaultFilter, readProgress } from "./session";
import { nyGradePaths, nyPracticeHref } from "@shared/nyGradePractice";
import { nyStudyPageHref } from "@shared/nyStudyPages";
import { safeCurrentDestination } from "@shared/funnelNavigation";

const items = Array.from({ length: 1000 }, (_, i) => ({
  id: i + 1, module: i < 500 ? "Safety" : "Treatment",
  isCalc: i % 2 === 0, difficulty: i < 100 ? "hard" : "medium",
}));
afterEach(() => vi.unstubAllGlobals());
describe("grade practice", () => {
  it("serves every fresh item before repeating, then prioritizes misses", () => {
    const answered: Record<number, { correct: boolean }> = {};
    for (let round = 0; round < 66; round++) {
      const ids = chooseIds(items, answered, defaultFilter);
      expect(new Set(ids).size).toBe(15);
      for (const id of ids) {
        expect(answered[id]).toBeUndefined();
        answered[id] = { correct: !!(id % 3) };
      }
    }
    const last = chooseIds(items, answered, defaultFilter);
    expect(last.slice(0, 10).every(id => !answered[id])).toBe(true);
    expect(last.slice(10).every(id => answered[id].correct === false)).toBe(true);
  });
  it("respects topic, calculation and difficulty within every mode", () => {
    const settings = { ...defaultFilter.settings, difficulty: "hard" as const };
    const filter = { ...defaultFilter, calc: true, module: "Safety", settings };
    const progress = { 1: { saved: true }, 3: { low: true }, 5: { correct: false }, 2: { correct: false }, 501: { saved: true } };
    expect(chooseIds(items, progress, { ...filter, mode: "bookmarked" })).toEqual([1]);
    expect(chooseIds(items, progress, { ...filter, mode: "low-confidence" })).toEqual([3]);
    expect(chooseIds(items, progress, { ...filter, mode: "missed" })).toEqual([5]);
    expect(chooseIds(items, progress, { ...filter, module: "Treatment" })).toEqual([]);
    const quick = chooseIds(items, progress, { ...filter, mode: "quick10" });
    expect(quick).toHaveLength(10);
    expect(quick.every(id => id <= 100 && id % 2 === 1)).toBe(true);
  });
  it("accepts only scoped flags within the bank even after a storage error", () => {
    vi.stubGlobal("localStorage", { getItem: (k: string) => k === "one" ?
      '{"1000":{"correct":false,"prompt":"ignored"},"0":{},"1001":{}}' : "invalid" });
    expect(readProgress("one")).toEqual({ 1000: { correct: false, low: false, saved: false } });
    expect(readProgress("two")).toEqual({});
  });
  it("keeps the correct activity on return without retaining arbitrary parameters", () => {
    for (const grade of nyGradePaths) {
      for (const href of [nyPracticeHref(grade, "course"), nyPracticeHref(grade, "sample"),
        nyStudyPageHref(grade, "plan", { from: "course", section: 2 }),
        nyStudyPageHref(grade, "case"), nyStudyPageHref(grade, "equipment")]) {
        expect(safeCurrentDestination(href + "&token=discard")).toBe(href);
      }
    }
  });
});

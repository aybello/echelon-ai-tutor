import { describe, expect, it } from "vitest";
import { validatedOperatorCounts } from "../scripts/lib/operatorInventoryRefresh";
import { resolveCourseKey } from "./courseRegistry";
import {
  inventoryDate,
  mathCounts,
  mathCourseCount,
  mathQuestionCount,
  operatorCountAnswer,
  operatorInventory,
} from "./operatorInventory";
import snapshot from "./operatorQuestionCounts.json";
import { formatQuestionBankCount } from "./questionBankDisplay";

describe("operator inventory refresh", () => {
  const retired = "fl-wastewater-treatment";
  const previous = { [retired]: 250, oit: 100 };
  const replacements = ["d", "c", "b", "a"].map(level => ({ key: `${retired}-${level}`, questionCount: 500 }));
  const current = [...replacements, { key: "oit", questionCount: 110 }];
  const validate = (feed: unknown) => validatedOperatorCounts(feed, previous, "fixture");

  it("replaces the combined Florida bank with all four classes without carrying over its count", () => {
    const counts = validate(current);
    expect(counts).toEqual(Object.fromEntries(current.map(p => [p.key, p.questionCount])));
    expect(() => validatedOperatorCounts([...current, { key: retired, questionCount: 250 }], counts, "fixture"))
      .toThrow(`Retired bank ${retired}`);
  });

  it.each(current)("rejects a missing $key even when the other banks are present", ({ key }) => {
    expect(() => validate(current.filter(p => p.key !== key))).toThrow(`Missing bank ${key}`);
  });

  it("rejects invalid counts and duplicate replacement banks", () => {
    expect(() => validate([{ ...current[0], questionCount: 0 }, ...current.slice(1)])).toThrow();
    expect(() => validate([...current, current[0]])).toThrow("duplicate operator bank");
  });

  it("keeps the dated snapshot consistent with the release list", () => {
    const products = Object.entries(snapshot.counts).map(([key, questionCount]) => ({ key, questionCount }));
    expect(validatedOperatorCounts(products, snapshot.counts, "snapshot")).toEqual(snapshot.counts);
  });
});

describe("operator question totals", () => {
  it("counts each active operator bank once and assigns it to one region", () => {
    const inventory = operatorInventory();
    const keys = Object.keys(snapshot.counts);
    const banks = keys.map(key => {
      const course = resolveCourseKey(key);
      expect(course?.isActive).toBe(true);
      expect(course?.track).not.toBe("construction-electrician");
      return course?.questionBankKey;
    });
    expect(new Set(banks).size).toBe(keys.length);
    expect(inventory.banks).toBe(keys.length);
    expect(inventory.canada).toBe(inventory.ontario + inventory.western + inventory.quebec);
    expect(inventory.questions).toBe(Object.values(snapshot.counts).reduce((sum, n) => sum + n, 0));
    expect(inventory.questions).toBe(inventory.canada + inventory.us);
    expect(inventory.countFor("class1")).toBe(snapshot.counts["class1-water"]);
    expect(inventory.countFor("missing")).toBeUndefined();
  });

  it("does not add calculation questions to the course or catalogue total twice", () => {
    const inventory = operatorInventory();
    expect(mathCourseCount()).toBe(19);
    expect(mathQuestionCount()).toBe(Object.values(snapshot.calculations).reduce((sum, count) => sum + count, 0));
    for (const [key, count] of Object.entries(mathCounts)) {
      expect(Number.isSafeInteger(count)).toBe(true);
      expect(count).toBeGreaterThan(0);
      expect(count).toBeLessThanOrEqual(inventory.countFor(key)!);
    }
  });

  it("uses live totals without filling missing courses from the dated snapshot", () => {
    const live = operatorInventory([
      { key: "class1", questionCount: 1234 },
      { key: "qc-opa", questionCount: 250 },
      { key: "us-class1-water", questionCount: 230 },
    ]);
    expect(live.countFor("class1-water")).toBe(1234);
    expect(live.countFor("oit")).toBeUndefined();
    expect(formatQuestionBankCount(live.countFor("class1"))).toBe("1,234 questions");
    expect(operatorCountAnswer(live, "en")).toContain("1,714 practice questions");
    const french = operatorCountAnswer(live, "fr");
    expect(french).toContain(`${(1484).toLocaleString("fr-CA")} pour le Canada`);
    expect(french).not.toContain(inventoryDate("fr"));
    expect(operatorCountAnswer(operatorInventory(), "fr")).toContain(inventoryDate("fr"));
  });
});

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { getAllCourses, type CourseEntry } from "./courseRegistry";
import { ALL_INDIVIDUAL_EXAM_TYPES, allAccessExamTypes, getUnlockedExamTypes } from "./products";
import { TRADES, US_TRADES, isWaterCourse, tradeForCourse, tradeOf, tradePageHref } from "./trades";

describe("one list of trades", () => {
  it("places every course, generated rows and old aliases included, in exactly one listed trade", () => {
    const ids = TRADES.map(trade => trade.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const course of getAllCourses()) {
      expect(ids, course.courseKey).toContain(tradeOf(course));
      for (const key of [course.courseKey, ...course.aliases]) expect(tradeForCourse(key), key).toBe(tradeOf(course));
    }
  });

  it("does not guess from province or class: OIT and 309A share both", () => {
    const oit = getAllCourses().find(course => course.courseKey === "oit")!;
    const electrician = getAllCourses().find(course => course.courseKey === "electrician-309a")!;
    expect([oit.provinceOrRegion, oit.examFamily, oit.classLevel])
      .toEqual([electrician.provinceOrRegion, electrician.examFamily, electrician.classLevel]);
    expect([tradeOf(oit), tradeOf(electrician)]).toEqual(["water", "electrician"]);
  });

  it("gives an unknown course no trade, so nothing about water is shown for it", () => {
    for (const key of [undefined, null, "", "not-a-course"]) expect(tradeForCourse(key)).toBeUndefined();
    expect(isWaterCourse(undefined)).toBe(false);
  });

  it("names every trade in both languages and starts it on a real address", () => {
    for (const trade of TRADES) {
      for (const text of [trade.name, trade.detail]) expect(text.en && text.fr, trade.id).toBeTruthy();
      expect(trade.start).toMatch(/^\/[a-z0-9#-]/);
    }
  });

  it("opens a trade's page on its own country's site, and stays put on a preview copy", () => {
    const canada = TRADES.find(trade => trade.id === "electrician")!, texas = US_TRADES.find(trade => trade.id === "electrician")!;
    expect(tradePageHref(canada, "CA", "echeloninstitute.ca")).toBe("/courses/electrician-309a");
    expect(tradePageHref(canada, "CA", "www.echelonpass.com")).toBe("https://echeloninstitute.ca/courses/electrician-309a");
    expect(tradePageHref(texas, "US", "echelonpass.com")).toBe("/courses/tx-journeyman-electrician");
    expect(tradePageHref(texas, "US", "echeloninstitute.ca")).toBe("https://echelonpass.com/courses/tx-journeyman-electrician");
    for (const host of [undefined, "localhost", "preview.example.test"]) expect(tradePageHref(canada, "CA", host)).toBe("/courses/electrician-309a");
  });
});

describe("old All-Access passes", () => {
  const owned = new Set(getUnlockedExamTypes("bundle-all-access"));

  it("open every individual water course and nothing from another trade", () => {
    for (const examType of ALL_INDIVIDUAL_EXAM_TYPES) {
      expect(owned.has(examType), examType).toBe(tradeForCourse(examType) === "water");
    }
    expect(owned.has("electrician-309a")).toBe(false);
  });

  // Recorded from the live rules on 2027-01-01, before trades existed. A pass may gain water courses, never lose one.
  it("still open every course they opened before", () => {
    const before = ["oit", "oit-ww", "wqa", "limited-surface-water",
      ...[1, 2, 3, 4].flatMap(level => [`class${level}-water`, `class${level}-ww`, `class${level}-water-dist`, `class${level}-wastewater-coll`]),
      ...[1, 2, 3, 4].flatMap(level => [`wpi-class${level}-water`, `wpi-class${level}-wastewater`, `wpi-class${level}-water-dist`, `wpi-class${level}-water-coll`])];
    for (const examType of before) expect(owned.has(examType), examType).toBe(true);
  });

  it("do not open a new trade that is added to the product list later", () => {
    expect(allAccessExamTypes(["oit", "electrician-309a", "power-engineer-class-4"])).toEqual(["oit"]);
  });
});

describe("a second electrician exam", () => {
  afterEach(() => { vi.doUnmock("./courseRegistry"); vi.resetModules(); });

  it("is an electrician course but inherits nothing that belongs to 309A alone", async () => {
    const original = getAllCourses().find(course => course.courseKey === "electrician-309a")!;
    const synthetic: CourseEntry = { ...original, courseKey: "electrician-synthetic", questionBankKey: "electrician-synthetic", productKey: "electrician-synthetic", aliases: [] };
    vi.resetModules();
    vi.doMock("./courseRegistry", async load => {
      const real = await load<typeof import("./courseRegistry")>();
      const add = (find: (key: string) => CourseEntry | undefined) => (key: string) => key === synthetic.courseKey ? synthetic : find(key);
      return { ...real, resolveCourseKey: add(real.resolveCourseKey), getCourseByKey: add(real.getCourseByKey) };
    });
    const trades = await import("./trades");
    expect(trades.tradeForCourse(synthetic.courseKey)).toBe("electrician");
    const { isStateMockReserve } = await import("../server/stateMockReserve");
    expect([isStateMockReserve("electrician-309a", 90001), isStateMockReserve(synthetic.courseKey, 90001)]).toEqual([true, false]);
    const { isInteractiveCourseEligible } = await import("./interactiveEligibility");
    expect([isInteractiveCourseEligible("electrician-309a"), isInteractiveCourseEligible(synthetic.courseKey)]).toEqual([false, true]);
  });
});

describe("trade decisions stay in this list", () => {
  // The track still names the exam in these files. Everywhere else, ask for the trade.
  const allowed = ["shared/courseRegistry.ts", "shared/trades.ts", "shared/seoCatalog.ts"];
  const files = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : files(path);
    return /\.tsx?$/.test(entry.name) && !/\.(test|spec|fixture)\./.test(entry.name) ? [path] : [];
  });

  it("no page or job compares an exam track to decide a trade", () => {
    const found = ["shared", "client/src", "server"].flatMap(files)
      .filter(path => !allowed.includes(path) && /[=!]==?\s*["']construction-electrician["']/.test(readFileSync(path, "utf8")));
    expect(found).toEqual([]);
  });
});

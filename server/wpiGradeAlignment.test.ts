import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extendedStateFor, extendedStates } from "../shared/extendedMock";
import { matchedUSCourses, US_STATE_CONFIGS, usLocalExamLabel } from "../shared/usExamRouting";
import { wpiWaterMock } from "../shared/wpiWaterMock";
import { usWastewaterMock } from "../shared/usWastewaterMock";
import { mockSpecification } from "./mockExamSession";
import { wpiOutlineDraw } from "./wpiOutlineDraw";

const effective = new Date("2027-01-01T06:00:00Z");
const profileFor = (key: string, code: string) => wpiWaterMock(key, code, effective) ?? usWastewaterMock(key, code, effective);
const t = ["Equipment Operation & Maintenance", "Treatment Process", "Laboratory Analysis", "Safety & Admin"];
const c = [t[0], "Collection System O&M & Restoration", "Lift Station Operation and Maintenance",
  "Collection System Monitoring & Evaluation", "Safety & Regulations"];
const wt = ["Treatment Process", "Laboratory Analysis", "Equipment O&M", "Source Water", "Safety & Admin"];
const wd = ["Distribution System Components", "Equipment Installation, O&M & Repair",
  "Water Quality Monitoring & Lab", "Security, Safety, Admin & Public Interactions"];

function poolFor(modules: string[]) {
  return [...modules, "Unmapped"].flatMap((module, i) => Array.from({ length: 160 }, (_, n) => ({
    id: 160 * i + n + 1, module, isCalc: n % 2 === 1, cognitiveLevel: n < 80 ? "recall" : "application",
  })));
}

describe("grade-specific 100-scored portion of ordinary shared US practice", () => {
  // Independent of the implementation. The criteria order differs by stream.
  it.each([
    ["wpi-class1-wastewater", t, [39,38,10,13], [0,9,1,0], [13,6,4,8]],
    ["wpi-class2-wastewater", t, [37,40,10,13], [2,6,3,1], [13,8,2,7]],
    ["wpi-class3-wastewater", t, [30,40,15,15], [4,5,4,1], [9,6,3,9]],
    ["wpi-class4-wastewater", t, [28,42,15,15], [7,4,0,5], [6,7,7,5]],
    ["wpi-class1-water-coll", c, [27,27,18,14,14], [4,3,2,0,1], [21,19,15,14,11]],
    ["wpi-class2-water-coll", c, [25,25,18,16,16], [1,4,5,0,0], [10,10,8,9,8]],
    ["wpi-class3-water-coll", c, [23,24,18,18,17], [1,3,4,4,0], [6,5,3,7,4]],
    ["wpi-class4-water-coll", c, [23,23,16,20,18], [3,5,1,0,7], [5,4,3,5,3]],
    ["wpi-class2-water", wt, [32,16,24,15,13], [5,1,4,0,0], [8,8,8,7,4]],
    ["wpi-class3-water", wt, [33,16,23,15,13], [6,1,3,0,2], [7,7,6,6,4]],
    ["wpi-class4-water", wt, [35,17,20,14,14], [6,2,5,1,1], [5,11,4,7,3]],
    ["wpi-class2-water-dist", wd, [32,28,20,20], [6,3,1,1], [11,12,11,6]],
    ["wpi-class3-water-dist", wd, [23,25,25,27], [4,3,4,1], [4,11,11,7]],
    ["wpi-class4-water-dist", wd, [23,21,30,26], [4,8,3,1], [5,6,12,5]],
  ] as const)("draws %s by exact topic, calculation and recall quotas when classified", (key, modules, topics, math, recall) => {
    const profile = profileFor(key, "AK")!;
    const pool = poolFor(modules);
    for (const r of [0, 0.5, 0.99]) {
      const draw = wpiOutlineDraw(key, profile, pool, 100, () => r).selected!;
      expect(new Set(draw).size).toBe(100);
      expect(draw.every(item => pool.includes(item))).toBe(true);
      const groups = modules.map(module => draw.filter(item => item.module === module));
      expect(groups.map(g => g.length)).toEqual(topics);
      expect(groups.map(g => g.filter(item => item.isCalc).length)).toEqual(math);
      expect(groups.map(g => g.filter(item => item.cognitiveLevel === "recall").length)).toEqual(recall);
    }
  });

  it.each([
    ["GA", "wpi-class3-water", wt, [30,13,23,10,24], 12],
    ["GA", "wpi-class4-water", wt, [33,13,21,9,24], 15],
    ["GA", "wpi-class1-water-coll", c, [28,20,18,18,16], 8],
    ["GA", "wpi-class3-wastewater", t, [45,30,15,10], 15],
    ["NV", "wpi-class4-water-coll", c, [25,25,15,15,20], 15],
    ["NV", "wpi-class4-wastewater", t, [35,35,20,10], 18],
    ["MT", "wpi-class2-wastewater", t, [45,30,15,10], 12],
    ["AL", "wpi-class1-wastewater", t, [39,38,10,13], 10],
    ["AL", "wpi-class1-water-coll", c, [27,27,18,14,14], 10],
    ["TN", "wpi-class2-water-coll", c, [25,25,18,16,16], 10],
  ] as const)("respects %s / %s totals without inferring classifications", (code, key, modules, topics, math) => {
    const pool = poolFor(modules).map(item => ({ ...item, cognitiveLevel: null }));
    const draw = wpiOutlineDraw(key, profileFor(key, code)!, pool, 100).selected!;
    expect(modules.map(m => draw.filter(q => q.module === m).length)).toEqual(topics);
    expect(draw.filter(q => q.isCalc)).toHaveLength(math);
  });

  it("keeps topic quotas and total calculations when one math area runs short", () => {
    const key = "wpi-class2-water";
    const profile = profileFor(key, "CT")!;
    const pool = poolFor(wt).filter(item => !item.isCalc || item.module !== wt[0]);
    const draw = wpiOutlineDraw(key, profile, pool, 100).selected!;
    expect(draw.filter(item => item.isCalc)).toHaveLength(10);
    expect(wt.map(m => draw.filter(item => item.module === m).length)).toEqual([32,16,24,15,13]);
    expect(wpiOutlineDraw(key, profile, pool.filter(q => q.module !== wt[1]), 100))
      .toEqual({ missing: [wt[1]], selected: null });
    expect(() => wpiOutlineDraw(key, profile, [...pool, pool[0]], 100)).toThrow(/identity/);
  });
});

it("limits longer practice to the original 54 pairings and 19 additional class matches", () => {
  const original: { state: string; key: string; extended: boolean }[] =
    JSON.parse(readFileSync("docs/us-launch/us-format-review-2026-12.json", "utf8"));
  const extra = {
    CT: ["us-class1-water", "wpi-class2-water", "wpi-class3-water", "wpi-class4-water",
      "us-class1-water-dist", "wpi-class2-water-dist", "wpi-class3-water-dist", "wpi-class4-water-dist"],
    GA: ["us-class1-water", "wpi-class3-water", "wpi-class4-water", "us-class1-water-dist", "wpi-class1-water-coll"],
    MT: ["us-class1-water", "wpi-class2-water", "wpi-class3-water", "us-class1-water-dist", "wpi-class2-water-dist", "wpi-class3-water-dist"],
  };
  const expected = new Set([
    ...original.filter(r => r.extended).map(r => r.state + "/" + r.key),
    ...Object.entries(extra).flatMap(([code, keys]) => keys.map(key => code + "/" + key)),
  ]);
  const keys = matchedUSCourses(US_STATE_CONFIGS.AK).map(course => course.courseKey);
  expect(keys).toHaveLength(16);
  const actual = new Set<string>();
  for (const state of extendedStates) for (const key of keys) {
    if (!extendedStateFor(key, state)) continue;
    actual.add(state + "/" + key);
    expect(matchedUSCourses(US_STATE_CONFIGS[state]).some(c => c.courseKey === key)).toBe(true);
    expect(mockSpecification(key, state, undefined, undefined, true)).toMatchObject({
      count: 110, scoredCount: 100, extendedState: state,
    });
  }
  expect(actual).toEqual(expected);
});

it("uses the state's real class and stream, including the Missouri date boundary", () => {
  expect(wpiWaterMock("wpi-class2-water-dist", "CT")?.name).toContain("DS Class I");
  expect(wpiWaterMock("wpi-class3-water-dist", "MT")?.name).toContain("Class 1A");
  expect(wpiWaterMock("wpi-class2-water", "GA")).toBeUndefined();
  expect(wpiWaterMock("wpi-class3-water-dist", "OH")).toBeUndefined();
  expect(wpiWaterMock("wpi-class2-water", "MO", new Date(effective.getTime() - 1))).toBeUndefined();
  expect(wpiWaterMock("wpi-class2-water", "MO", effective)?.name).toContain("Drinking Water C");
  expect(profileFor("wpi-class2-wastewater", "TN")).toBeUndefined();
  expect(profileFor("wpi-class1-water-coll", "TN")).toBeUndefined();
  expect(profileFor("wpi-class1-wastewater", "MT")).toBeUndefined();
  expect(profileFor("wpi-class3-water", "NY")).toBeUndefined();
  expect(wpiWaterMock("wpi-class2-water")).toBeUndefined();
  expect(usLocalExamLabel(US_STATE_CONFIGS.CT, matchedUSCourses(US_STATE_CONFIGS.CT)
    .find(course => course.courseKey === "us-class1-water-dist"))).toBe("Small Water System Operator");
});

it.each([
  ["2027-01-01T05:59:59Z", 136, 53, 39],
  ["2027-01-01T06:00:00Z", 147, 57, 45],
] as const)("covers all four shared streams across every state at %s", (instant, total, wastewater, higherWater) => {
  const now = new Date(instant);
  const shared = matchedUSCourses(US_STATE_CONFIGS.AK).filter(course =>
    course.examFamily === "us-wpi" || course.examFamily === "western");
  let placements = 0, wastewaterMatches = 0, waterMatches = 0;
  for (const state of Object.values(US_STATE_CONFIGS)) {
    const catalogue = new Set(matchedUSCourses(state, undefined, now).map(course => course.courseKey));
    for (const course of shared) {
      const key = course.courseKey;
      const water = wpiWaterMock(key, state.code, now);
      const sewer = usWastewaterMock(key, state.code, now);
      const listed = catalogue.has(key);
      const isWastewater = course.track.startsWith("wastewater-");
      const context = state.code + "/" + key;
      expect(!!water, context).toBe(listed && !isWastewater && course.classLevel > 1);
      expect(!!sewer, context).toBe(listed && isWastewater);
      if (!listed) {
        expect(extendedStateFor(key, state.code), context).toBeUndefined();
        continue;
      }
      placements++;
      if (sewer) wastewaterMatches++;
      if (water) waterMatches++;
      const form = mockSpecification(key, state.code, now);
      expect(form.scoredCount, context).toBe(100);
      const profile = water ?? sewer;
      if (profile) expect(Object.values(profile.targets).reduce((a, b) => a + b), context).toBe(100);
    }
  }
  expect([placements, wastewaterMatches, waterMatches]).toEqual([total, wastewater, higherWater]);
});

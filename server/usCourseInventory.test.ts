import { expect, it, onTestFinished, vi } from "vitest";
import { wastewaterPaths, wastewaterVersion } from "../shared/wastewaterPaths";
import { getCommercialAvailability } from "./commercialAvailability";
import { getDb } from "./db";
import { quizRouter } from "./routers/quizRouter";
import type { TrpcContext } from "./_core/context";
import { TEXAS_CLASS_D_WATER_BLUEPRINT, US_CLASS1_DIST_BLUEPRINT, US_CLASS1_WATER_BLUEPRINT } from "./usMockBlueprint";
import chapters from "../content/us-practice-250/water-overviews.json";

vi.mock("./db", async original => ({ ...await original<typeof import("./db")>(), getDb: vi.fn() }));

function caller(rows: unknown[]) {
  const query = { from: () => ({ where: () => Object.assign([...rows], { limit: () => rows }) }) };
  vi.mocked(getDb).mockResolvedValue({ select: () => query } as unknown as Awaited<ReturnType<typeof getDb>>);
  return quizRouter.createCaller({ user: null, studentEmail: null, req: { headers: {}, cookies: {} }, res: {} } as TrpcContext);
}

it.each([
  ["us-ww-treatment", 572, 148],
  ["us-ww-collection", 617, 129],
] as const)("uses the same distinct, released practice pool as commerce for %s", async (courseKey, totalQuestions, calculationQuestions) => {
  onTestFinished(() => { vi.unstubAllEnvs(); });
  vi.stubEnv("US_WASTEWATER_RELEASE", wastewaterVersion);
  const api = caller([{ totalQuestions: 999, calculationQuestions: 12 }]);
  vi.mocked(getDb).mockClear();
  const db = { select: vi.fn() };
  const inventory = await api.getCourseInventory({ courseKey });
  expect(inventory).toEqual({
    courseKey, totalQuestions, calculationQuestions, conceptualCards: totalQuestions - calculationQuestions,
    mockQuestions: 100,
  });
  expect(await getCommercialAvailability(db, [{ key: courseKey }])).toEqual([
    { key: courseKey, questionCount: inventory.totalQuestions },
  ]);
  expect(getDb).not.toHaveBeenCalled();
  expect(db.select).not.toHaveBeenCalled();
});

it.each([undefined, "ww-2026-12-v2", "ww-2026-12-v5"])(
  "does not publish inventory when the pass release is absent or mismatched (%s)",
  async release => {
    onTestFinished(() => { vi.unstubAllEnvs(); });
    vi.stubEnv("US_WASTEWATER_RELEASE", release);
    const api = caller([{ totalQuestions: 999, calculationQuestions: 12 }]);
    vi.mocked(getDb).mockClear();
    const db = { select: vi.fn() };
    const products = [{ key: "us-ww-treatment" }, { key: "us-ww-collection" }];
    for (const { key: courseKey } of products) {
      await expect(api.getCourseInventory({ courseKey })).rejects.toMatchObject({ code: "NOT_FOUND" });
    }
    expect(await getCommercialAvailability(db, products)).toEqual([]);
    expect(getDb).not.toHaveBeenCalled();
    expect(db.select).not.toHaveBeenCalled();
  },
);

it.each(wastewaterPaths)("keeps edition $key out of product inventory even on release", async path => {
  onTestFinished(() => { vi.unstubAllEnvs(); });
  vi.stubEnv("US_WASTEWATER_RELEASE", wastewaterVersion);
  const api = caller([]);
  vi.mocked(getDb).mockClear();
  await expect(api.getCourseInventory({ courseKey: path.key })).rejects.toMatchObject({ code: "NOT_FOUND" });
  expect(getDb).not.toHaveBeenCalled();
});

it.each([
  ["us-texas-class-d-water", 60],
  ["us-class1-water", 100],
  ["us-class1-water-dist", 100],
  ["pa-wastewater-treatment-part1-general", 100],
  ["fl-water-treatment-c", 100],
  ["fl-water-distribution-l3", 50],
] as const)("reports the default form for %s independently of the published total", async (courseKey, mockQuestions) => {
  for (const totalQuestions of [120, 250, 500]) {
    const api = caller([{ totalQuestions, calculationQuestions: 15 }]);
    expect(await api.getCourseInventory({ courseKey })).toEqual({
      courseKey, totalQuestions, calculationQuestions: 15, conceptualCards: totalQuestions - 15, mockQuestions,
    });
  }
});

it.each([
  ["us-texas-class-d-water", TEXAS_CLASS_D_WATER_BLUEPRINT],
  ["us-class1-water", US_CLASS1_WATER_BLUEPRINT],
  ["us-class1-water-dist", US_CLASS1_DIST_BLUEPRINT],
] as const)("supplies missing notes on exactly the %s modules and preserves published chapters", async (bankKey, areas) => {
  const notes = chapters[bankKey];
  expect(new Set(Object.keys(notes))).toEqual(new Set(areas.map(area => area.module)));
  for (const [name, chapter] of Object.entries(notes)) {
    expect(chapter.title).toBe(name);
    expect(chapter.keyPoints.length).toBeGreaterThanOrEqual(3);
    expect(chapter.examTips.length).toBeGreaterThanOrEqual(2);
    expect(chapter.intro.length).toBeGreaterThan(30);
  }
  expect(await caller([]).getModuleOverviews({ bankKey })).toEqual(notes);
  const revised = { [areas[0].module]: { title: "Later version" } };
  const api = caller([{ overviewsJson: JSON.stringify(revised) }]);
  expect(await api.getModuleOverviews({ bankKey })).toEqual({ ...notes, ...revised });
});

it("does not supply water notes to any other course or conceal malformed data", async () => {
  for (const bankKey of ["class1-water", "fl-water-treatment-c", "constructor", "__proto__"]) {
    expect(await caller([]).getModuleOverviews({ bankKey })).toBeNull();
  }
  const api = caller([{ overviewsJson: "{" }]);
  await expect(api.getModuleOverviews({ bankKey: "us-class1-water" })).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
});

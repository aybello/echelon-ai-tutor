/**
 * US Class I integration guards.
 *
 * These tests exist to prove the separation claims, not to decorate the build.
 * Each one would fail loudly if a future change let US and Canadian content mix.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import * as courseRegistry from "../shared/courseRegistry";
import {
  getAllActiveCourseKeys,
  getAllCourses,
  getCourseByKey,
  getCoursesForFamily,
  getCoursesForSubscriptionTier,
  courseKeyToTierStrict,
  resolveCourseKey,
} from "../shared/courseRegistry";
import { courseActivityScope } from "./courseActivityScope";
import { mockBlueprintForBank, selectBlueprintQuestions, type ClassifiedQuestion } from "./mockBlueprint";
import {
  US_CLASS1_BLUEPRINT_VERSION,
  US_CLASS1_DIST_BANK,
  US_CLASS1_DIST_BLUEPRINT,
  US_CLASS1_WATER_BANK,
  US_CLASS1_WATER_BLUEPRINT,
  usMockBlueprintForBank,
  TEXAS_CLASS_D_WATER_BANK,
  TEXAS_CLASS_D_WATER_BLUEPRINT,
} from "./usMockBlueprint";
import { resolveUSStudyContext } from "./usStudyContextServer";
import { buildTutorSystemPrompt } from "./_core/aiTutorPolicy";

const US_COURSE_KEYS = ["us-class1-water", "us-class1-water-dist"];

afterEach(() => vi.restoreAllMocks());

describe("US courses stay separate from Canadian courses", () => {
  it("registers both US Class I courses in their own exam family", () => {
    for (const key of US_COURSE_KEYS) {
      const course = getCourseByKey(key);
      expect(course, `${key} must exist`).toBeDefined();
      expect(course!.examFamily).toBe("us-wpi");
      expect(course!.provinceOrRegion).toBe("united-states");
    }
  });

  it("never exposes a US bank key to a Canadian course or the reverse", () => {
    // Compare against EVERY Canadian course, including inactive and retired
    // ones. getCoursesForFamily filters to active, which would hide a
    // collision with a retired bank.
    const usCourses = US_COURSE_KEYS.map(k => getCourseByKey(k)!);
    const canadianIdentifiers = new Set<string>();
    for (const course of getAllCourses()) {
      if (course.examFamily === "us-wpi") continue;
      canadianIdentifiers.add(course.courseKey);
      canadianIdentifiers.add(course.questionBankKey);
      canadianIdentifiers.add(course.productKey);
      for (const alias of course.aliases) canadianIdentifiers.add(alias);
    }
    for (const course of usCourses) {
      for (const identifier of [course.courseKey, course.questionBankKey, course.productKey, ...course.aliases]) {
        expect(canadianIdentifiers.has(identifier)).toBe(false);
      }
      // Namespaced, so a future typo cannot silently collide with Canada.
      expect(course.questionBankKey.startsWith("us-")).toBe(true);
      expect(course.courseKey.startsWith("us-")).toBe(true);
    }
  });

  it("gives US courses their own product keys and routes", () => {
    const canadian = [...getCoursesForFamily("ontario"), ...getCoursesForFamily("western")];
    for (const key of US_COURSE_KEYS) {
      const course = getCourseByKey(key)!;
      expect(canadian.some(c => c.productKey === course.productKey)).toBe(false);
      expect(canadian.some(c => c.quizPath === course.quizPath)).toBe(false);
      expect(canadian.some(c => c.mockExamPath === course.mockExamPath)).toBe(false);
    }
  });

  it("publishes exactly the two reviewed US courses, and no others", () => {
    for (const key of US_COURSE_KEYS) {
      expect(getCourseByKey(key)!.isActive).toBe(true);
      expect(getAllActiveCourseKeys()).toContain(key);
    }
    // The US family must never grow silently. A third US course has to be
    // added here deliberately, with its own reviewed bank.
    const active = getCoursesForFamily("us-wpi");
    expect(active).toHaveLength(2);
    expect(active.map(c => c.courseKey).sort()).toEqual([...US_COURSE_KEYS].sort());
  });

  it("still resolves unknown keys to undefined", () => {
    expect(resolveCourseKey("us-class1-nonexistent")).toBeUndefined();
    expect(resolveCourseKey("")).toBeUndefined();
  });

  it("never grants a US course through a Canadian subscription tier", () => {
    // Both US courses reuse the "class1" tier label. That is only safe
    // because tier resolution is family-scoped and active-scoped.
    for (const family of ["ontario", "western"] as const) {
      const tiered = getCoursesForSubscriptionTier("class1", family);
      expect(tiered.every(c => c.examFamily === family)).toBe(true);
      expect(tiered.some(c => US_COURSE_KEYS.includes(c.courseKey))).toBe(false);
    }
    // And a US key cannot be claimed under a Canadian family.
    for (const key of US_COURSE_KEYS) {
      expect(courseKeyToTierStrict(key, "ontario")).toBeNull();
      expect(courseKeyToTierStrict(key, "western")).toBeNull();
    }
    // A Canadian course key is equally refused under the US family, so the
    // separation holds in both directions.
    for (const course of getCoursesForFamily("ontario")) {
      expect(courseKeyToTierStrict(course.courseKey, "us-wpi")).toBeNull();
    }
  });

  it("serves active courses and still fails closed on inactive ones", () => {
    // The published US courses now pass the active gate.
    for (const key of US_COURSE_KEYS) {
      expect(() => courseActivityScope(key, { requireActive: true })).not.toThrow();
      expect(courseActivityScope(key).course.courseKey).toBe(key);
    }
    // Active Canadian courses are unaffected by the gate.
    for (const course of getCoursesForFamily("ontario")) {
      expect(() => courseActivityScope(course.courseKey, { requireActive: true })).not.toThrow();
    }
    // All real courses may be active. Retire a clone through both public lookup
    // boundaries rather than mutating the registry's indexed entry references.
    const original = getCourseByKey("us-class1-water")!;
    const inactive = { ...original, aliases: [...original.aliases], isActive: false };
    const realGet = courseRegistry.getCourseByKey;
    const realResolve = courseRegistry.resolveCourseKey;
    vi.spyOn(courseRegistry, "getCourseByKey").mockImplementation(key => key === inactive.courseKey ? inactive : realGet(key));
    vi.spyOn(courseRegistry, "resolveCourseKey").mockImplementation(key => key === inactive.courseKey ? inactive : realResolve(key));
    expect(getCourseByKey(inactive.courseKey)).toBe(inactive);
    expect(resolveCourseKey(inactive.courseKey)).toBe(inactive);
    expect(() => courseActivityScope(inactive.courseKey, { requireActive: true })).toThrow(/Unknown study course/);
    expect(courseActivityScope(inactive.courseKey)).toEqual({ course: inactive, keys: [inactive.courseKey] });
    expect(getAllCourses().find(course => course.courseKey === original.courseKey)).toBe(original);
    expect(original.isActive).toBe(true);
    // An unknown key is refused outright, never silently allowed.
    expect(() => courseActivityScope("not-a-course", { requireActive: true })).toThrow();
  });
});

describe("US mock blueprints match the drafted allocations", () => {
  it("uses the exact Treatment allocation", () => {
    const total = US_CLASS1_WATER_BLUEPRINT.reduce((n, a) => n + a.total, 0);
    const recall = US_CLASS1_WATER_BLUEPRINT.reduce((n, a) => n + a.recall, 0);
    const calc = US_CLASS1_WATER_BLUEPRINT.reduce((n, a) => n + a.calculations, 0);
    expect([total, recall, total - recall, calc]).toEqual([100, 40, 60, 10]);
  });

  it("uses the exact Distribution allocation", () => {
    const total = US_CLASS1_DIST_BLUEPRINT.reduce((n, a) => n + a.total, 0);
    const recall = US_CLASS1_DIST_BLUEPRINT.reduce((n, a) => n + a.recall, 0);
    const calc = US_CLASS1_DIST_BLUEPRINT.reduce((n, a) => n + a.calculations, 0);
    expect([total, recall, total - recall, calc]).toEqual([100, 45, 55, 9]);
  });

  it("refuses an unknown bank or a mismatched criteria version", () => {
    expect(usMockBlueprintForBank("us-class1-water", 2024)).toBeNull();
    expect(usMockBlueprintForBank("class1-water", US_CLASS1_BLUEPRINT_VERSION)).toBeNull();
    expect(usMockBlueprintForBank("", US_CLASS1_BLUEPRINT_VERSION)).toBeNull();
  });

  it("keeps the dormant Texas Class D profile separate from WPI Class I", () => {
    const total = TEXAS_CLASS_D_WATER_BLUEPRINT.reduce((n, area) => n + area.total, 0);
    const calculations = TEXAS_CLASS_D_WATER_BLUEPRINT.reduce((n, area) => n + area.calculations, 0);
    expect([total, calculations]).toEqual([60, 8]);
    expect(usMockBlueprintForBank(TEXAS_CLASS_D_WATER_BANK, 1)).toBe(TEXAS_CLASS_D_WATER_BLUEPRINT);
    expect(usMockBlueprintForBank(TEXAS_CLASS_D_WATER_BANK, US_CLASS1_BLUEPRINT_VERSION)).toBeNull();
  });

  it("has the server select the exact Texas Class D scored blueprint", () => {
    const pool: ClassifiedQuestion[] = [];
    let id = 1;
    for (const area of TEXAS_CLASS_D_WATER_BLUEPRINT) {
      for (const level of ["recall", "application"]) {
        for (const isCalc of [true, false]) {
          for (let i = 0; i < area.total; i++) {
            pool.push({ id: id++, module: area.module, isCalc, cognitiveLevel: level });
          }
        }
      }
    }

    const picked = selectBlueprintQuestions(pool, TEXAS_CLASS_D_WATER_BLUEPRINT, 60);
    expect(picked).toHaveLength(60);
    for (const area of TEXAS_CLASS_D_WATER_BLUEPRINT) {
      const inArea = picked.filter(question => question.module === area.module);
      expect(inArea).toHaveLength(area.total);
      expect(inArea.filter(question => question.cognitiveLevel === "recall")).toHaveLength(area.recall);
      expect(inArea.filter(question => question.isCalc)).toHaveLength(area.calculations);
    }
  });

  it("routes US banks to US profiles through the shared resolver", () => {
    expect(mockBlueprintForBank(US_CLASS1_WATER_BANK, US_CLASS1_BLUEPRINT_VERSION))
      .toBe(US_CLASS1_WATER_BLUEPRINT);
    expect(mockBlueprintForBank(US_CLASS1_DIST_BANK, US_CLASS1_BLUEPRINT_VERSION))
      .toBe(US_CLASS1_DIST_BLUEPRINT);
    // A US bank asked for a Canadian criteria version gets nothing, never a
    // Canadian outline as a fallback.
    expect(mockBlueprintForBank(US_CLASS1_WATER_BANK, 1999)).toBeNull();
  });

  it("refuses to build a form when a domain lacks capacity instead of borrowing", () => {
    // A pool missing the calculation questions one domain requires.
    const pool: ClassifiedQuestion[] = [];
    let id = 1;
    for (const area of US_CLASS1_WATER_BLUEPRINT) {
      for (let i = 0; i < area.total + 5; i++) {
        pool.push({
          id: id++,
          module: area.module,
          isCalc: false, // deliberately no calculations anywhere
          cognitiveLevel: i < area.recall ? "recall" : "application",
        });
      }
    }
    expect(() => selectBlueprintQuestions(pool, US_CLASS1_WATER_BLUEPRINT, 100))
      .toThrow(/Insufficient classified questions/);
  });

  it("builds a valid Treatment form when capacity exists", () => {
    const pool: ClassifiedQuestion[] = [];
    let id = 1;
    for (const area of US_CLASS1_WATER_BLUEPRINT) {
      // Generous surplus in every bucket.
      for (const level of ["recall", "application"]) {
        for (const isCalc of [true, false]) {
          for (let i = 0; i < area.total; i++) {
            pool.push({ id: id++, module: area.module, isCalc, cognitiveLevel: level });
          }
        }
      }
    }
    const picked = selectBlueprintQuestions(pool, US_CLASS1_WATER_BLUEPRINT, 100);
    expect(picked).toHaveLength(100);
    expect(new Set(picked.map(q => q.id)).size).toBe(100);
    for (const area of US_CLASS1_WATER_BLUEPRINT) {
      const inArea = picked.filter(q => q.module === area.module);
      expect(inArea).toHaveLength(area.total);
      expect(inArea.filter(q => q.cognitiveLevel === "recall")).toHaveLength(area.recall);
      expect(inArea.filter(q => q.isCalc)).toHaveLength(area.calculations);
    }
  });
});

describe("US study context is server-resolved and fails closed", () => {
  it("resolves a recognized state for a US course", () => {
    const context = resolveUSStudyContext("us-class1-water", "AZ");
    expect(context).not.toBeNull();
    expect(context!.stateCode).toBe("AZ");
    expect(context!.unitConvention).toBe("us-customary");
  });

  it("drops an unrecognized state rather than passing it through", () => {
    const context = resolveUSStudyContext("us-class1-water", "Narnia");
    expect(context).not.toBeNull();
    expect(context!.stateCode).toBeNull();
    expect(context!.stateName).toBeNull();
  });

  it("returns null for Canadian or unknown courses", () => {
    expect(resolveUSStudyContext("class1-water", "AZ")).toBeNull();
    expect(resolveUSStudyContext("wpi-class1-water", "AZ")).toBeNull();
    expect(resolveUSStudyContext("not-a-course", "AZ")).toBeNull();
  });
});

describe("US tutor prompt carries the right guardrails", () => {
  const base = {
    courseName: "US Class I Water Treatment",
    question: null,
    selectedIndex: null,
    patternMode: false,
    recentPerformance: [],
  };

  it("requires US units and refuses state licensing advice", () => {
    const prompt = buildTutorSystemPrompt({
      ...base,
      examFamily: "us-wpi",
      usContext: { stateName: "Arizona", unitConvention: "us-customary" },
    });
    expect(prompt).toContain("US gallons");
    expect(prompt).toContain("never Imperial gallons");
    expect(prompt).toContain("state certifying authority");
    expect(prompt).toMatch(/display context only/);
    // Must never promise accreditation or credit.
    expect(prompt).toMatch(/accredited, approved, endorsed/);
  });

  it("does not leak US rules into Canadian courses", () => {
    for (const family of ["ontario", "western"] as const) {
      const prompt = buildTutorSystemPrompt({ ...base, examFamily: family });
      expect(prompt).not.toContain("US gallons");
      expect(prompt).not.toContain("state certifying authority");
    }
  });

  it("omits the state sentence when no state is known", () => {
    const prompt = buildTutorSystemPrompt({ ...base, examFamily: "us-wpi", usContext: null });
    expect(prompt).toContain("US gallons");
    expect(prompt).not.toContain("display context only");
  });
});

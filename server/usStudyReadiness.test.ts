import { wastewaterPaths, wastewaterStreamForProduct, wastewaterStudyHref } from "../shared/wastewaterPaths";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { adaptCourseQuestionsToInteractiveDrills } from "../client/src/lib/courseInteractiveAdapter";
import { purchasedCourseNavigation } from "../client/src/pages/accountAccess";
import { US_STATE_PRACTICE_BANKS } from "../shared/pennsylvaniaBanks";
import { ALL_PRODUCTS, getAllUnlockedExamTypes } from "../shared/products";
import { REPLACED_US_COURSES, US_TRADE_RELEASE_KEYS, US_COMMERCIAL_RELEASE_KEYS } from "../shared/usCommercialRelease";
import { getStateByCode, US_STATE_CONFIGS, usCatalogueCourses, usCourseHref } from "../shared/usExamRouting";
import { getUsFormulaCategories, US_FORMULA_STREAMS } from "../shared/usFormulaSheets";
import { FREE_TRIAL_LIMIT } from "./_core/access";
import { COMMERCIAL_RELEASE_PRODUCT_KEYS, selectCommercialAvailability } from "./commercialAvailability";
import { courseActivityScope } from "./courseActivityScope";
import { mockSpecification, selectMockQuestions } from "./mockExamSession";
import { buildFullAccessSample, buildPreviewSample, parseLearnerQuestions, previewRowsForBank } from "./routers/quizRouter";

// Offline checks of the released source packages. Production still needs a
// separate inventory check against the published, learner-visible DB rows.
type StoredRow = Parameters<typeof parseLearnerQuestions>[0][number];
type SourceRow = Omit<StoredRow, "id" | "options"> & { options: string[]; correctAnswer: string };

describe("US individual course access and study content", () => {
  it("offers a USD route in every state and a study destination for every USD pass", () => {
    const products = ALL_PRODUCTS.filter(product => product.currency === "usd" && !Object.hasOwn(REPLACED_US_COURSES, product.key)
      // Trade courses are outside the operator catalogue. server/texasElectrician.test.ts covers them.
      && !US_TRADE_RELEASE_KEYS.includes(product.key));
    const expected = [...US_COMMERCIAL_RELEASE_KEYS, "us-class1-water", "us-class1-water-dist", "us-texas-class-d-water"];
    expect(products.map(product => product.key).sort()).toEqual([...expected, "us-ww-treatment", "us-ww-collection"].sort());
    const reachable = new Set(usCatalogueCourses().map(course => course.courseKey));
    const states = Object.values(US_STATE_CONFIGS);
    expect(states).toHaveLength(50);
    for (const state of states) {
      const listed = usCatalogueCourses(state);
      expect(listed.some(course => expected.includes(course.courseKey)), state.code).toBe(true);
      for (const course of listed) reachable.add(course.courseKey);
    }
    for (const { key } of products) {
      const signedStream = wastewaterStreamForProduct(key);
      if (signedStream) {
        expect(COMMERCIAL_RELEASE_PRODUCT_KEYS).toContain(key);
        expect(getAllUnlockedExamTypes([key])).toEqual([key]);
        for (const edition of wastewaterPaths.filter(path => path.stream === signedStream)) {
          const href = wastewaterStudyHref(signedStream, edition.code);
          expect(purchasedCourseNavigation(key, "echelonpass.com", edition.code)?.links.map(link => link.path))
            .toEqual([href + "&tab=practice", href + "&tab=mock"]);
        }
        continue;
      }
      expect(reachable.has(key), key).toBe(true);
      expect(COMMERCIAL_RELEASE_PRODUCT_KEYS).toContain(key);
      const { course } = courseActivityScope(key, { requireActive: true });
      expect(course).toMatchObject({ productKey: key, courseKey: key, questionBankKey: key });
      expect(mockSpecification(key).bankKey).toBe(key);
      expect(course.formulaPath, key).toBeTruthy();
      expect(course.flashcardPath, key).toBeTruthy();
      expect(getAllUnlockedExamTypes([key])).toEqual([key]);
      expect(purchasedCourseNavigation(key)?.links.map(link => link.path)).toEqual(
        expect.arrayContaining([course.quizPath, course.mockExamPath]),
      );
    }
  });

  it.each(US_STATE_PRACTICE_BANKS)("can deliver $courseKey from its released package", bank => {
    const key = bank.courseKey;
    const directory = join("content/us-banks", key);
    const manifest = JSON.parse(readFileSync(join(directory, "manifest.json"), "utf8"));
    const data = readFileSync(join(directory, manifest.file));
    expect(manifest).toMatchObject({ bankKey: key, count: bank.count, sha256: createHash("sha256").update(data).digest("hex") });
    const source: SourceRow[] = JSON.parse(data.toString("utf8"));
    expect(source.every(q => q.bankKey === key && q.options[q.correctIndex] === q.correctAnswer)).toBe(true);
    const rows = source.map((q, id) => ({ ...q, id: id + 1, options: JSON.stringify(q.options) }));
    const pool = parseLearnerQuestions(rows);
    expect(pool).toHaveLength(bank.count);
    expect(new Set(pool.map(q => q.id)).size).toBe(bank.count);
    expect(selectCommercialAvailability([{ key }], new Map([[key, pool.length]])))
      .toEqual(Object.hasOwn(REPLACED_US_COURSES, key) ? [] : [{ key, questionCount: bank.count }]);
    const preview = buildPreviewSample(previewRowsForBank(rows, key), FREE_TRIAL_LIMIT, "practice");
    expect(parseLearnerQuestions(preview)).toHaveLength(FREE_TRIAL_LIMIT);
    const mock = mockSpecification(key);
    const utahWastewater = key === "ut-wastewater-treatment" || key === "ut-wastewater-collection";
    const shortForms: Record<string, number> = {
      "wi-water-treatment": 80, "wi-water-distribution": 40, "wi-wastewater-general": 50,
      "wi-wastewater-ss-basic": 50, "fl-water-distribution-l3": 50, "fl-water-distribution-l2": 50, "fl-water-distribution-l1": 50,
      "fl-water-treatment-d": 50, "fl-wastewater-treatment-d": 50,
      "ca-wastewater-treatment-i": 80, "ca-wastewater-treatment-iv": 64, "ca-wastewater-treatment-v": 70,
      "ca-wastewater-collection-csm4": 85,
      "ok-water-distribution": 50, "ok-wastewater-collection": 50,
    };
    expect(mock.count).toBe(utahWastewater ? 110 : shortForms[key] ?? 100);
    expect(mock.scoredCount).toBe(shortForms[key] ?? 100);
    expect(selectMockQuestions(pool, {}, mock.count, () => 0.5)).toHaveLength(mock.count);
    expect(pool.filter(q => !q.isCalc)).toHaveLength(bank.conceptualCount);
    const sample = parseLearnerQuestions(buildFullAccessSample(rows, undefined, () => 0.5));
    expect(sample.some(q => !q.isCalc)).toBe(true);
    expect(adaptCourseQuestionsToInteractiveDrills(sample).examples.length).toBeGreaterThan(0);

    const { course } = courseActivityScope(key, { requireActive: true });
    const state = getStateByCode(bank.stateCode);
    for (const tool of ["practice", "mock", "flashcards", "formula"] as const) {
      const href = usCourseHref(course, tool, state?.code);
      expect(href?.split("?")[0]).toBe(`/us/${tool}/${key}`);
    }
    const stream = key.endsWith("-water-supply") ? "water-supply" : course.track;
    expect(US_FORMULA_STREAMS).toContain(stream);
    expect(getUsFormulaCategories(stream).some(category => category.formulas.length > 0)).toBe(true);
  });
});

// Offline checks for the Arizona and Alaska WPI routes. See WPI-WASTEWATER-CHECKS.md.
import assert from "node:assert/strict";
import safety from "./test-safety.cjs";
import { fileURLToPath } from "node:url";
import { loadPackage } from "./exam-bank-expansion-release.mjs";
import { loadGapPackage } from "./exam-bank-gap-1000-release.mjs";
import { verifyWastewaterPlan } from "./us-launch/plans.mjs";
import inventory from "../shared/operatorQuestionCounts.json" with { type: "json" };
import { matchedUSCourses, US_STATE_CONFIGS } from "../shared/usExamRouting.ts";
import { usWastewaterOutline } from "../shared/usWastewaterOutline.ts";
import { mockBlueprintForBank, selectBlueprintQuestions, WPI_COLLECTION_BANK } from "../server/mockBlueprint.ts";
import { projectCollection } from "../server/collectionMockPool.ts";
import { ENV } from "../server/_core/env.ts";
import {
  activeMockQuestion, issueMockSession, mockSpecification, scoredMockQuestionNums,
  selectMockQuestions, verifyMockSession,
} from "../server/mockExamSession.ts";
import { parseLearnerQuestions } from "../server/routers/quizRouter.ts";

safety.assertPreloaded();
ENV.cookieSecret = "wpi-offline-test-only";
// Use the same candidate mapping, withheld payload checks and receipt verification
// as the two governed importers. Do not run either importer's database routines.
const corrections = verifyWastewaterPlan();
const expansion = loadPackage();
const gap = loadGapPackage(fileURLToPath(new URL("../content/exam-bank-gap-1000/", import.meta.url)));
const additions = [...expansion.candidates, ...gap.candidates];

// Signals only. A lack of matching terms does not establish absence of a unit or
// determine whether a particular item applies in another jurisdiction.
const customary = /\b(?:MGD|ft|ft[23²³]|feet|foot|gpd|gpm|gals?|gallons?|inch(?:es)?|lbs?|pounds?|psi|8\.34|miles?|yards?|acres?|cfs)\b/i;
const metric = /\b(?:m[³²3]|metres?|millimetres?|centimetres?|kilometres?|litres?|km|mm|cm|m|L\/s|kg|kPa|ML\/d|MLD|L\/min|ML)\b/i;
const regional = /\b(?:canada|canadian|ontario|alberta|manitoba|provincial|province|saskatchewan|british columbia|eocp|whmis|ccohs|tdg|wsib)\b/i;
const hits = (rows, pattern) => rows.filter(q => pattern.test([q.question, ...q.options, q.explanation].join(" "))).length;

const report = [];
for (const stream of ["wastewater-treatment", "wastewater-collection"]) {
  const treatment = stream === "wastewater-treatment";
  for (const grade of [1, 2, 3, 4]) {
    const courseKey = `wpi-class${grade}-${treatment ? "wastewater" : "water-coll"}`;
    const bankKey = `wpi-class${grade}-${treatment ? "wastewater" : "wastewater-coll"}`;
    for (const state of [US_STATE_CONFIGS.AZ, US_STATE_CONFIGS.AK]) {
      const courses = matchedUSCourses(state, stream).filter(c => c.classLevel === grade);
      assert.equal(courses.length, 1, `${state.code} ${courseKey}`);
      const [course] = courses;
      assert.equal(course.courseKey, courseKey);
      assert.equal(course.questionBankKey, bankKey);
      assert.equal(course.productKey, courseKey);
      assert.equal(course.track, stream);
      assert.ok(course.isActive && course.quizPath && course.flashcardPath && course.mockExamPath);
    }

    const rows = additions.filter(r => r.bankKey === bankKey);
    const numbers = new Set(rows.map(r => r.questionNum));
    assert.equal(numbers.size, rows.length, `Duplicate number in ${bankKey}`);
    const withheld = expansion.manifest.withheld.filter(r => r.bankKey === courseKey);
    for (const item of withheld) assert.ok(!numbers.has(item.questionNum), `Withheld ${item.itemId}`);
    const manifest = gap.manifest.banks.find(b => b.courseKey === courseKey);
    if (manifest) {
      assert.equal(manifest.itemBankKey, bankKey);
      assert.equal(inventory.counts[courseKey], manifest.projectedTotal);
      assert.equal(rows.length, 200 - withheld.length + manifest.requested);
    } else {
      assert.equal(courseKey, "wpi-class4-wastewater");
      assert.equal(inventory.counts[courseKey], 907 + rows.length);
    }
    const fixes = corrections.filter(f => f.bankKey === bankKey);
    for (const fix of fixes) {
      const row = rows.find(r => r.questionNum === fix.questionNum);
      assert.ok(row, `Unknown correction ${bankKey} #${fix.questionNum}`);
      for (const [field, value] of Object.entries(fix.expected)) {
        const actual = field === "steps" ? JSON.parse(row.steps ?? "null") : row[field];
        assert.deepEqual(actual, value, `Changed original ${bankKey} #${fix.questionNum} ${field}`);
      }
    }

    // Like the importer, serialize options for the real practice parser. Package
    // candidates can establish form size, but cannot supply live module metadata.
    const pool = parseLearnerQuestions(rows.map(r => ({ ...r, options: JSON.stringify(r.options) })));
    assert.equal(pool.length, rows.length, `Malformed row in ${bankKey}`);
    assert.ok(pool.every(q => q.question && q.explanation && new Set(q.options).size === 4));
    const spec = mockSpecification(courseKey);
    assert.equal(spec.bankKey, bankKey);
    assert.equal(spec.scoredCount, 100);
    assert.equal(spec.count, treatment && grade === 4 ? 110 : 100);
    assert.equal(spec.duration, 10800);
    assert.equal(spec.passThreshold, 0.7);
    const form = selectMockQuestions(pool, {}, spec.count, () => 0.5);
    assert.equal(new Set(form.map(q => q.id)).size, spec.count);

    const owner = "offline-practice-test";
    const questionNums = form.map(q => q.id);
    const { token } = issueMockSession({
      ...spec, owner, preview: false, questionNums,
      unscoredQuestionNums: questionNums.slice(spec.scoredCount),
      issuedQuestions: form.map(q => ({
        questionNum: q.id, module: q.module, topic: q.topic ?? null, difficulty: q.difficulty ?? null,
        question: q.question, options: q.options, correctIndex: q.correctIndex, explanation: q.explanation,
        steps: q.steps ?? null, tip: q.tip ?? null, isCalc: q.isCalc,
      })),
    });
    const session = verifyMockSession(token, owner);
    assert.deepEqual(scoredMockQuestionNums(session), questionNums.slice(0, spec.scoredCount));
    for (const prompt of form.map(activeMockQuestion)) {
      assert.ok(!("correctIndex" in prompt || "explanation" in prompt || "steps" in prompt));
    }

    const blueprint = mockBlueprintForBank(bankKey, 2025);
    assert.equal(Boolean(blueprint), grade === 4);
    if (blueprint) {
      const outline = usWastewaterOutline(stream, grade);
      assert.deepEqual(blueprint.map(area => area.total), outline.topics.map(t => t.count));
      assert.equal(blueprint.reduce((n, area) => n + area.calculations, 0), outline.calculations);
    }
    let reviewedCollection;
    if (bankKey === WPI_COLLECTION_BANK) {
      const { projected, review } = projectCollection(pool);
      assert.equal(review.expected, 152);
      assert.equal(review.matched, review.expected);
      assert.equal(review.changed + review.missing, 0);
      const scored = selectBlueprintQuestions(projected, blueprint, 100, () => 0.5);
      assert.equal(scored.filter(q => q.isCalc).length, 16);
      assert.equal(scored.filter(q => q.cognitiveLevel === "recall").length, 20);
      reviewedCollection = projected.length;
    }
    const calc = pool.filter(q => q.isCalc);
    report.push({
      courseKey, snapshot: inventory.counts[courseKey], additions: pool.length, calc: calc.length,
      metric: hits(calc, metric), customary: hits(calc, customary), regional: hits(pool, regional),
      withheld: withheld.length, proposals: fixes.length,
      reviewedCollection: reviewedCollection ?? "n/a",
      matching2025Module: blueprint ? pool.filter(q => blueprint.some(a => a.module === q.module)).length : "n/a",
    });
  }
}
console.table(report);
console.log("Only the two addition packages were parsed. Live release status, mock feasibility and final wording remain unverified.");

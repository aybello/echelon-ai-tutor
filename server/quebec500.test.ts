import { expect, it } from "vitest";
import { buildCourse } from "../scripts/lib/quebec500.mjs";
import { QUEBEC_PRACTICE_BANKS, QC_PRACTICE_MOCK, quebecCalculationCount } from "../shared/quebecBanks";
import { isHeldQuebecBank } from "../shared/quebecStudyBanks";
import { drawQuebecWastewaterMock, QUEBEC_WASTEWATER_BANKS } from "../shared/quebecWastewater";
import { selectCommercialAvailability } from "./commercialAvailability";
import { buildFullAccessSample, parseLearnerQuestions, quebecPreviewRows } from "./routers/quizRouter";

// Offline projection only. Exercise the real selectors without exposing material in test diffs.
for (const bank of [...QUEBEC_PRACTICE_BANKS, ...QUEBEC_WASTEWATER_BANKS]) {
  it(bank.certificate + " preserves preview membership and makes all 500 eligible in an authorized pool", () => {
    const { base, added, bankKey } = buildCourse(bank.courseKey.slice(3));
    expect(bankKey).toBe(bank.bankKey);
    const rows = [...base, ...added].map(q => ({
      ...q, id: q.questionNum + 9000, options: JSON.stringify(q.options), steps: q.steps ?? null, tip: null,
    }));
    const parsed = parseLearnerQuestions(rows);
    expect(new Set(parsed.map(q => q.id)).size).toBe(500);
    expect(parsed.filter(q => !q.isCalc)).toHaveLength(bank.conceptualCount * 2);
    for (const surface of ["practice", "flashcards", "mock"] as const) {
      const ids = quebecPreviewRows(rows, surface).map(q => q.questionNum);
      expect(ids).toEqual(quebecPreviewRows(rows.slice(0, 250), surface).map(q => q.questionNum));
      if (surface !== "flashcards") expect(ids).toHaveLength(15);
    }
    let seed = 47;
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const seen = new Set<number>();
    for (let run = 0; run < 60; run++) {
      const sample = buildFullAccessSample(rows, 200, random);
      expect(sample).toHaveLength(200);
      for (const row of sample) seen.add(row.questionNum);
    }
    expect(seen.size).toBe(500);
    const available = selectCommercialAvailability([{ key: bank.courseKey }], new Map([[bankKey, 500]]));
    if ("profiles" in bank) {
      expect(isHeldQuebecBank(bankKey)).toBe(true);
      expect(available).toEqual([]);
      for (const profile of bank.profiles) {
        const eligible = new Set<number>();
        for (let run = 0; run < 300; run++) {
          const form = drawQuebecWastewaterMock(bank.courseKey, profile.id, parsed, random);
          expect(new Set(form.map(q => q.id)).size).toBe(profile.practiceCount);
          expect(bank.domains.map(d => form.filter(q =>
            d.modules.includes(q.module) || (q.topic && d.topics[q.module]?.includes(q.topic))).length)).toEqual(profile.practiceAllocation);
          form.forEach(q => eligible.add(q.id));
        }
        expect(eligible.size).toBe(500);
      }
    } else {
      expect(available).toEqual([{ key: bank.courseKey, questionCount: 500 }]);
      expect(QC_PRACTICE_MOCK.count).toBe(50);
      expect(quebecCalculationCount(bank.courseKey, 250)).toBe(base.filter(q => q.isCalc === "yes").length);
      expect(quebecCalculationCount(bank.courseKey, 500)).toBe(parsed.filter(q => q.isCalc).length);
      expect(quebecCalculationCount(bank.courseKey, 499)).toBeUndefined();
      expect(quebecCalculationCount(bank.courseKey, undefined)).toBeUndefined();
    }
  });
}

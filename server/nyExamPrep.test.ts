import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import activated from "../client/src/lib/nyPrep/activated";
import nonactivated from "../client/src/lib/nyPrep/nonactivated";
import collection from "../client/src/lib/nyPrep/collection";
import treatment from "../client/src/lib/nyPrep/treatment";
import distribution from "../client/src/lib/nyPrep/distribution";
import { nyExamProfile, nyMockVersion, nyWaterGrades } from "../shared/nyExamPrep";
import { banks } from "./wastewaterCourses/banks";
import { nyMockPool, nyPracticeTopics, selectNYMock } from "./wastewaterCourses/nyMock";

// Independent fixtures transcribed from the outline tables in docs/us-launch/NY-*.md.
// The older treatment outline specifies only a total number of calculations.
const outlines = [
  // Stream, grade, scored topic weights, calculations, total items presented.
  ["treatment", "1", [25,25,30,10,10], 10, 100],
  ["treatment", "2", [20,25,30,15,10], 12, 100],
  ["treatment", "3", [20,25,30,15,10], 15, 100],
  ["treatment", "4", [15,20,35,20,10], 18, 100],
  ["treatment", "1A", [39,38,10,13], [0,9,1,0], 110],
  ["treatment", "2A", [37,40,10,13], [2,6,3,1], 110],
  ["treatment", "3A", [30,40,15,15], [4,5,4,1], 110],
  ["treatment", "4A", [28,42,15,15], [7,4,0,5], 100],
  ["collection", "1", [27,27,18,14,14], [4,3,2,0,1], 110],
  ["collection", "2", [25,25,18,16,16], [1,4,5,0,0], 110],
  ["collection", "3", [23,24,18,18,17], [1,3,4,4,0], 110],
  ["collection", "4", [23,23,16,20,18], [3,5,1,0,7], 110],
] as const;

const forms = outlines.map(([stream, grade, counts, math, questions]) => {
  const bank = banks["us-ww-ny-" + stream]!;
  const profile = nyExamProfile("wastewater-" + stream, grade)!;
  return { stream, grade, counts, math, questions, bank, profile, pool: nyMockPool(bank, profile) };
});

describe("New York study paths", () => {
  it("keeps the 19 public paths complete, distinct and separate from paid study and mock questions", () => {
    const guides = [...nonactivated, ...activated, ...collection, ...treatment, ...distribution];
    expect(guides.map(g => g.grade)).toEqual([
      ...forms.map(f => f.grade), ...nyWaterGrades["water-treatment"], ...nyWaterGrades["water-distribution"],
    ]);
    expect(new Set(guides.map(g => g.worked.problem)).size).toBe(19);
    expect(guides.flatMap(g => g.sections)).toHaveLength(84);
    const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const privateStems = new Set(forms.flatMap(({ pool, bank }) =>
      [...pool, ...bank.practice, ...bank.mock].map(q => normalize(q.stem))));
    const publicStems = new Set<string>();
    guides.forEach((guide, i) => {
      expect(guide.questions).toHaveLength(12);
      if (forms[i]) expect(guide.sections).toHaveLength(forms[i].counts.length);
      expect(guide.sections.every((s, i) => s.lesson && s.fieldCheck && guide.questions.some(q => q.section === i))).toBe(true);
      expect(guide.worked.steps.length).toBeGreaterThanOrEqual(2);
      expect(guide.sources.length).toBeGreaterThan(1);
      expect(guide.sources.every(s => new URL(s.url).protocol === "https:")).toBe(true);
      for (const q of guide.questions) {
        expect(guide.sections[q.section]).toBeDefined();
        expect(new Set(q.choices).size).toBe(4);
        expect(q.choices[q.correct] && q.explanation).toBeTruthy();
        expect(privateStems.has(normalize(q.prompt))).toBe(false);
        publicStems.add(normalize(q.prompt));
      }
      expect(new Set(guide.questions.map(q => q.correct)).size).toBe(4);
    });
    expect(publicStems.size).toBe(228);
  });

  it("pins ordered ids, options, grading, outlines and explanations for saved attempts", () => {
    // Legacy drafts still reference these rows by index. The only v2 changes
    // to the pinned outline are the number presented and the pretest count.
    const digest = createHash("sha256");
    const legacy = createHash("sha256");
    for (const { profile, pool } of forms) {
      const { questions, unscored, ...v1 } = profile;
      legacy.update(JSON.stringify([v1, pool]));
      digest.update(JSON.stringify([profile, pool]));
    }
    expect(legacy.digest("hex")).toBe("eead135d1051524adc72434493856536eafd044267ebdc93d605d0a65faf0a22");
    expect([nyMockVersion, digest.digest("hex")]).toEqual([
      "ny-outline-2026-12-v2", "c81cba55201aabe18f8973c1291b6f9d134b953a1736995860ff81e7d89f31eb",
    ]);
    expect(new Set(forms.flatMap(f => f.pool.map(q => q.stem))).size).toBe(374);
  });

  it.each(forms)("matches the $stream $grade form length and scored quotas on different draws", ({ profile, pool, counts, math, bank, questions }) => {
    expect(profile.questions).toBe(questions);
    expect(profile.unscored).toBe(questions - 100);
    expect(pool.length).toBeGreaterThanOrEqual(questions);
    const practice = nyPracticeTopics(bank)[profile.track]!;
    expect(practice).toHaveLength(profile.track === "nonactivated" ? 434 : 494);
    const arithmetic = bank.practice.filter(q => q.calculation).map(q => q.id);
    if (profile.track === "collection") {
      arithmetic.push("us-ww-ny-collection.wetweather.practice.19", "us-ww-ny-collection.inspection.practice.19");
    }
    expect(practice.filter(q => q.math).map(q => q.id).sort()).toEqual(
      arithmetic.filter(id => practice.some(q => q.id === id)).sort(),
    );
    expect(profile.topics.every((_, i) => practice.some(q => q.section === i))).toBe(true);
    const practiceIds = new Set(practice.map(x => x.id));
    expect(pool.every(q => !practiceIds.has(q.id) && q.explanation && q.options[q.key] && new Set(q.options).size === 4)).toBe(true);
    const variants = new Set<string>();
    for (let start = 0; start < pool.length; start += 19) {
      const order = pool.map((_, i) => (i + start) % pool.length);
      const selected = selectNYMock(profile, pool, order);
      expect(selected).toHaveLength(100);
      expect(new Set(selected).size).toBe(100);
      const draw = selected.map(i => pool[i]);
      const byTopic = profile.topics.map(({ area }) => draw.filter(q => q.area === area));
      expect(byTopic.map(rows => rows.length)).toEqual(counts);
      if (typeof math === "number") expect(draw.filter(q => q.calculation)).toHaveLength(math);
      else expect(byTopic.map(rows => rows.filter(q => q.calculation).length)).toEqual(math);
      variants.add(selected.slice().sort((a,b) => a-b).join());
    }
    expect(variants.size).toBeGreaterThan(1);
  });

  it("rejects invalid streams, stale classifications, repeated prompts and missing math coverage", () => {
    const { profile, pool, bank } = forms[0];
    expect(nyExamProfile("wastewater-collection", "2A")).toBeUndefined();
    expect(nyExamProfile("water-treatment", "1")).toBeUndefined();
    expect(nyExamProfile("wastewater-treatment", "1AB")).toBeUndefined();
    expect(() => nyMockPool(banks["us-ww-md-treatment"]!, profile)).toThrow(/belong/);
    expect(() => nyMockPool({ ...bank, mock: bank.mock.filter(q => q.id !== pool[0].id) }, profile)).toThrow(/mapping/);
    expect(() => selectNYMock(profile, [...pool, { ...pool[0], id: "extra" }], [])).toThrow(/Invalid/);
    const insufficient = pool.filter(q => !q.calculation);
    expect(() => selectNYMock(profile, insufficient, insufficient.map((_, i) => i))).toThrow(/Insufficient/);
  });
});

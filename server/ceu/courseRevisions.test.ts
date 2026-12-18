import { describe, expect, it } from "vitest";
import { ceuModuleSlides } from "../../shared/ceuSlides";
import type { CeuCurriculum } from "../../shared/ceuLearning";
import { experiments } from "../../client/src/components/academy/lessonExperiments";
import {
  ceuCourse,
  ceuCurricula,
  previousCeuCourse,
  publicCeuCourse,
} from "./catalogue";
import { ceuExamQuestions } from "./assessment";
import conceptExams from "./revisions/conceptExams.json";
import questions from "./revisions/questions.json";

const finals = (c: CeuCurriculum) => [
  ...c.finalAssessment,
  ...(c.alternateFinalAssessment ?? []),
];
const byId = (id: string) =>
  ceuCurricula.flatMap(c => c.modules).find(m => m.id === id)!;
const allFinals = ceuCurricula.flatMap(finals);
function answer(id: string) {
  const q = allFinals.find(q => q.id === "ceu-" + id + "-r2")!;
  return q.choices[q.correctIndex];
}

describe("Continuing education revisions", () => {
  it("retains every resume position, teaching section and illustration location", () => {
    for (const c of ceuCurricula) {
      const previous = previousCeuCourse(c.key)!;
      expect(c.version).toBe(previous.version);
      const path = (course: CeuCurriculum) =>
        course.modules.flatMap(m =>
          ceuModuleSlides(m).map(s => [
            s.id,
            s.kind,
            s.title === "Priority order: capacity, evidence, communication"
              ? "Parallel response under pressure"
              : s.title,
            s.body.includes("<svg"),
            s.body.includes("<img"),
          ])
        );
      expect(path(c)).toEqual(path(previous));
    }
  });

  it("uses fresh question IDs, links revised practice and keeps the prior forms gradable in any order", () => {
    const pending = new Set(Object.keys({ ...questions, ...conceptExams }));
    for (const c of ceuCurricula) {
      const previous = previousCeuCourse(c.key)!;
      const active = finals(c);
      const prior = finals(previous);
      const before = prior.concat(previous.modules.flatMap(m => m.checks));
      const after = active.concat(c.modules.flatMap(m => m.checks));
      expect(new Set(after.map(q => q.id)).size).toBe(before.length);
      for (const [i, q] of before.entries()) {
        const current = after[i];
        if (!pending.delete(q.id)) {
          expect(current.id).toBe(q.id);
          expect(current.choices).toEqual(q.choices);
          expect(current.correctIndex).toBe(q.correctIndex);
          continue;
        }
        expect(current.id).toBe(q.id + "-r2");
        if (i >= prior.length) expect(current.previousQuestionId).toBe(q.id);
      }
      const restored = ceuExamQuestions(
        c,
        prior.map(q => ({
          questionId: q.id,
          choiceOrder: [3, 0, 2, 1],
        }))
      );
      for (const [i, q] of restored.entries()) {
        expect(q.prompt).toBe(prior[i].prompt);
        expect(q.choices[q.correctIndex]).toBe(
          prior[i].choices[prior[i].correctIndex]
        );
      }
      const payload = JSON.stringify(publicCeuCourse(c));
      for (const q of active.filter(q => q.id.endsWith("-r2"))) {
        expect(payload).not.toContain(q.id);
      }
    }
    expect([...pending]).toEqual([]);
  });

  it("keeps feedback independent of shuffled answer positions", () => {
    for (const q of allFinals)
      expect(q.explanation).not.toMatch(
        /\b(?:first|second|third|fourth|last) (?:choice|option)|\b(?:option|choice)s? [A-D]\b/
      );
  });

  it("detects length shortcuts even when answer positions are shuffled", () => {
    for (const c of ceuCurricula) {
      const pool = finals(c);
      const ranks = [0, 0, 0, 0];
      for (const q of pool) {
        const lengths = q.choices.map(a => a.trim().length);
        const correct = lengths[q.correctIndex];
        const ties = lengths.filter(n => n === correct).length;
        lengths
          .sort((a, b) => a - b)
          .forEach((n, i) => {
            if (n === correct) ranks[i] += 1 / ties;
          });
      }
      // Split ties evenly. A random length rank scores 25%, a pass needs 80%.
      const limit = c.key.endsWith("-treatment-concepts") ? 0.45 : 0.65;
      expect(Math.max(...ranks) / pool.length, c.key).toBeLessThan(limit);
    }
  });

  it("rounds the final mass, solids age and CT ratio only after computing from source inputs", () => {
    const key = "activated-sludge-troubleshooting-";
    const mass = (n: number) => Math.round(n).toLocaleString("en-US") + " kg";
    expect(answer(key + "inventory-boundary-f1")).toBe(
      mass(Math.PI * 10 ** 2 * (0.6 * 5 + 0.3 * 8))
    );
    expect(answer(key + "inventory-boundary-a1")).toBe(
      mass(2 * Math.PI * 7 ** 2 * (0.5 * 4 + 0.3 * 7.5))
    );
    expect(answer(key + "nitrogen-diagnosis-a3")).toBe(
      ((2400 * 3.4) / (70 * 8 + 5600 * 0.018)).toFixed(1) + " days"
    );
    expect(answer("disinfection-ct-ct-inputs-f2")).toBe(
      (90 / (73 + ((88 - 73) * 0.4) / 0.5)).toFixed(2)
    );
    expect(answer("disinfection-ct-ct-inputs-a2")).toBe(
      ((0.8 * 110) / 105).toFixed(2)
    );
    const feed = byId("feed-calibration");
    expect(feed.lesson).toContain("12% w/v available chlorine");
    expect(feed.lesson).toContain((11.31 * 1.33 * 0.485).toFixed(7));
    expect(feed.evidence).toContain((11.016 * 1.335 * 0.492).toFixed(8));
    expect(feed.evidence).toContain((15 * 1.335 * 0.492).toFixed(4));
  });

  it("keeps reporting parallel, distinguishes internal sludge and plots actual jar means", () => {
    expect(byId("sampling").lesson).toContain("Never wait for the lab review");
    expect(byId("limits").lesson).toContain(
      "no first-arrival time or upper bound"
    );
    expect(byId("response-plan").lesson).not.toContain(
      "Communication comes third"
    );
    expect(byId("process-map").lesson).toContain("return to aeration");
    expect(byId("solids-age").lesson).toContain("Change in stored solids");
    const jar = byId("jar-design").lesson;
    const svg = jar.match(/<svg.*?<\/svg>/s)![0];
    const bars = [...svg.matchAll(/<rect [^>]*height="(\d+)"/g)].map(m =>
      Number(m[1])
    );
    const means = jar
      .split("\n")
      .filter(s => /^\| [1-6] \|/.test(s))
      .map(s => Number(s.split("|")[8]));
    expect(means).toEqual([1.04, 0.74, 0.66, 0.59, 0.53, 0.47]);
    expect(bars).toEqual(means.map(n => Math.round(n * 108)));
    expect(svg.match(/>Low pH</g)).toHaveLength(2);
  });

  it("places each interactive on a real teaching slide and covers all courses with a new or revised visual", () => {
    const found = new Set<string>();
    for (const c of ceuCurricula) {
      let hasVisual = false;
      const before = previousCeuCourse(c.key)!;
      for (const [i, m] of c.modules.entries()) {
        const svgs = (text: string) => text.match(/<svg.*?<\/svg>/gs) ?? [];
        if (svgs(m.lesson).join("") !== svgs(before.modules[i].lesson).join(""))
          hasVisual = true;
        for (const s of ceuModuleSlides(m)) {
          const example = experiments[s.id];
          if (!example) continue;
          expect(s.kind).toBe("lesson");
          expect(s.body).not.toContain("<svg");
          expect(found.has(s.id)).toBe(false);
          found.add(s.id);
          hasVisual = true;
          const outputs = example.choices.map((_, i) => example.read(i));
          expect(new Set(outputs.map(o => o.result)).size).toBe(outputs.length);
          for (const { graphic } of outputs) {
            if (graphic.kind === "bars" || graphic.kind === "parts") {
              const values = graphic.values.map(v => v[1]);
              expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
              const extent =
                graphic.kind === "parts"
                  ? values.reduce((a, b) => a + b)
                  : Math.max(...values);
              expect(extent).toBeLessThanOrEqual(graphic.max + 1e-8);
            }
          }
        }
      }
      expect(hasVisual, c.key).toBe(true);
    }
    expect([...found].sort()).toEqual(Object.keys(experiments).sort());
    expect(experiments["filters:concept-3"].read(1).graphic).toMatchObject({
      values: [
        ["A · 24 m²", 9],
        ["B · 36 m²", 5.5],
        ["Combined", 6.9],
      ],
    });
    expect(experiments["ct-inputs:concept-5"].read(1).result).toBe(
      "80 ÷ 91.4 ≈ 0.88"
    );
  });
});

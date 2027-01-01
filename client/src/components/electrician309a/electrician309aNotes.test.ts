import React, { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { workedExampleSteps } from "@shared/courseSuite";
import { ELECTRICIAN_309A_MODULES } from "@shared/electrician309aBlueprint";
import { ELECTRICIAN_309A_NOTES, ELECTRICIAN_309A_NOTES_LIMITS } from "./electrician309aNotes";

// The drawings build their artwork when the file loads, so React must exist first.
let hasCircuitDrawing: typeof import("./CircuitDrawings").hasCircuitDrawing;
let Electrician309AStudySupplement: typeof import("./Electrician309AStudySupplement").Electrician309AStudySupplement;
beforeAll(async () => {
  vi.stubGlobal("React", React);
  ({ hasCircuitDrawing } = await import("./CircuitDrawings"));
  ({ Electrician309AStudySupplement } = await import("./Electrician309AStudySupplement"));
});

const notes = Object.values(ELECTRICIAN_309A_NOTES);
const examples = (code: keyof typeof ELECTRICIAN_309A_NOTES) =>
  [ELECTRICIAN_309A_NOTES[code].workedExample, ...ELECTRICIAN_309A_NOTES[code].moreExamples];
const tasks = ELECTRICIAN_309A_MODULES.flatMap(m => m.tasks.map(t => t.code));
/** Sub-tasks per task in the occupational standard behind the current exam. */
const SUBTASKS: Record<string, number> = {
  "A-1": 3, "A-2": 3, "A-3": 5, "A-4": 3, "A-5": 2, "A-6": 2,
  "B-7": 4, "B-8": 3, "B-9": 2, "B-10": 2, "B-11": 4, "B-12": 4, "B-13": 2, "B-14": 3, "B-15": 5,
  "C-16": 5, "C-17": 7, "C-18": 3, "C-19": 3, "C-20": 2, "C-21": 2,
  "D-22": 4, "D-23": 4, "D-24": 6, "D-25": 3, "E-26": 4, "E-27": 4, "E-28": 3,
};
/** Code rule, section or table citations, including the bare "8-102" form. */
const CODE_CITATION = /\bCEC\b|\bC22\.1\b|\b(rule|section|table|appendix)\s+\d|(?<![\d-])\b\d{1,2}-\d{3,4}\b/i;

describe("309A study notes", () => {
  it("covers every exam section with complete study notes", () => {
    expect(Object.keys(ELECTRICIAN_309A_NOTES)).toEqual(ELECTRICIAN_309A_MODULES.map(m => m.code));
    for (const n of notes) {
      expect(n.summary!.length).toBeGreaterThan(80);
      expect(n.objectives.length).toBeGreaterThanOrEqual(3);
      expect(n.keyFacts!.length).toBeGreaterThanOrEqual(5);
      expect(n.formulas!.length).toBeGreaterThanOrEqual(1);
      expect(n.mistakes!.length).toBeGreaterThanOrEqual(4);
      for (const table of [n.table!, ...n.topics.flatMap(t => t.table ?? [])]) {
        expect(table.rows.every(row => row.length === table.columns.length)).toBe(true);
      }
      for (const point of n.topics.flatMap(t => t.points)) expect(point.length, point).toBeLessThan(220);
      expect(n.moreExamples.length).toBeGreaterThanOrEqual(2);
      for (const example of [n.workedExample, ...n.moreExamples]) expect(workedExampleSteps(example).steps).toHaveLength(4);
    }
  });

  it("covers all 28 tasks and 97 sub-tasks in order", () => {
    const topics = notes.flatMap(n => n.topics.map(t => ({ ...t, area: n.area })));
    expect(topics.map(t => t.task)).toEqual(tasks);
    for (const topic of topics) {
      expect(topic.task[0]).toBe(topic.area);
      expect(topic.subtasks).toEqual(Array.from({ length: SUBTASKS[topic.task]! }, (_, i) => `${topic.task}.0${i + 1}`));
      expect(topic.points.length, topic.task).toBeGreaterThanOrEqual(5);
    }
    expect(topics.flatMap(t => t.subtasks)).toHaveLength(97);
  });

  it("places all 22 circuit drawings beside a topic that explains them", () => {
    const used = new Set(notes.flatMap(n => n.topics.flatMap(t => t.drawings ?? [])));
    expect([...used].sort()).toEqual(Array.from({ length: 22 }, (_, i) => `E${String(i + 1).padStart(2, "0")}`));
    for (const id of used) expect(hasCircuitDrawing(id), id).toBe(true);
  });

  it("cites no Code rule or table number and states the course limits", () => {
    for (const bad of ["CEC 8-102", "Rule 28", "see 28-306", "Table 2"]) expect(bad).toMatch(CODE_CITATION);
    for (const fine of ["600-208Y/120 V", "joins 4-5-6", "4-20 mA", "CSA Z462", "4-to-1 rule"]) expect(fine).not.toMatch(CODE_CITATION);
    for (const text of notes.map(n => JSON.stringify(n))) expect(text).not.toMatch(CODE_CITATION);
    expect(ELECTRICIAN_309A_NOTES_LIMITS).toContain("do not reproduce Canadian Electrical Code rules or tables");
    expect(ELECTRICIAN_309A_NOTES_LIMITS).toContain("not affiliated with the Red Seal Program, any apprenticeship authority or CSA");
  });

  it("keeps the worked-example arithmetic right", () => {
    const close = (a: number, b: number, tol = 0.05) => expect(Math.abs(a - b), `${a} against ${b}`).toBeLessThanOrEqual(tol);
    const has = (text: string, ...values: string[]) => { for (const value of values) expect(text).toContain(value); };
    const sin = (deg: number) => Math.sin(deg * Math.PI / 180);

    const [ladder, sling, trapeze] = examples("A");
    close(6 / 4, 1.5); close(Math.hypot(6, 1.5), 6.2); close(Math.hypot(6, 1.5) + 1, 7.2);
    has(ladder!, "1.5 m", "≈ 6.2 m", "7.2 m");
    close(900 / (2 * sin(60)), 520, 1); close(900 / (2 * sin(30)), 900, 0.01);
    has(sling!, "≈ 520 kg", "= 900 kg");
    close(((12 + 7 + 5) * 3 + 6) / 2, 39, 0);
    has(trapeze!, "24 kg/m", "72 kg", "78 kg", "39 kg");

    const [transformer, fault, neutral, capacitors] = examples("B");
    close(75000 / (1.73 * 600), 72.3); close(75000 / (1.73 * 208), 208, 0.5); close(600 / 208, 2.9); close(208 / 72.3, 2.9);
    has(transformer!, "≈ 72.3 A", "≈ 208 A");
    close(208 / 0.04, 5200, 0.01);
    has(fault!, "= 5200 A");
    const a = 120 / 30, b = 120 / 18, open = 240 / (a + b);
    close(open, 22.5, 0.001); close(open * a, 90, 0.001); close(open * b, 150, 0.001);
    has(neutral!, "= 50 A", "= 38 A", "= 12 A", "≈ 22.5 A", "= 90 V", "150 V");
    const kva1 = 100 / 0.75, kva2 = 100 / 0.95, kvar1 = Math.sqrt(kva1 ** 2 - 1e4), kvar2 = Math.sqrt(kva2 ** 2 - 1e4);
    close(kva1, 133.3); close(kva2, 105.3); close(kvar1, 88.2); close(kvar2, 32.9); close(kvar1 - kvar2, 55.3);
    close(kva1 / (1.73 * 0.6), 128, 0.5); close(kva2 / (1.73 * 0.6), 101, 0.5);
    has(capacitors!, "88.2", "32.9", "55.3 kvar", "≈ 128 A", "≈ 101 A");

    const [drop, offset, heater, heads] = examples("C");
    close(2 * 30 * 16 * 0.0052, 5.0, 0.02); close((2 * 30 * 16 * 0.0052) / 120 * 100, 4.2);
    close(2 * 30 * 16 * 0.0033, 3.17, 0.005); close((2 * 30 * 16 * 0.0033) / 120 * 100, 2.6);
    has(drop!, "4.2%", "3.17 V", "2.6%");
    close(200 / sin(30), 400, 0.001); close(200 * (1 / sin(30) - 1 / Math.tan(Math.PI / 6)), 54, 0.5); close(1500 + 54 - 400, 1154, 0);
    has(offset!, "= 400 mm", "= 54 mm", "= 1554 mm", "1154 mm");
    close(240 ** 2 / 4500, 12.8, 0.001); close(208 / 12.8, 16.25, 0.001); close(4500 / 240, 18.75, 0.001);
    close(208 * 16.25, 3380, 0.001); close(3380 / 4500 * 100, 75, 0.2);
    has(heater!, "= 12.8 Ω", "= 16.25 A", "18.75 A", "= 3380 W", "≈ 75%");
    close(2 * 25 * 1.25 * 0.0052, 0.325, 0.0001); close(0.325 / 12 * 100, 2.7); close(0.325 / 120 * 100, 0.3);
    has(heads!, "= 1.25 A", "≈ 0.33 V", "≈ 2.7%");

    const [motor, horsepower, unbalance, fan] = examples("D");
    close((1800 - 1750) / 1800 * 100, 2.8); close(28 * 1.25, 35, 0);
    has(motor!, "= 1800 rpm", "≈ 2.8%", "= 35 A");
    const input = 50 * 746 / 0.93, volts = 1.73 * 575 * 0.86;
    close(50 * 746, 37300, 0); close(input, 40108, 1); close(input / volts, 46.9); close(37300 / volts, 43.6);
    has(horsepower!, "= 37300 W", "≈ 40108 W", "≈ 46.9 A", "43.6 A");
    close((600 + 588 + 576) / 3, 588, 0); close(12 / 588 * 100, 2.0);
    has(unbalance!, "= 588 V", "= 12 V", "≈ 2.0%");
    close(120 * 45 / 4, 1350, 0); close(575 * 45 / 60, 431, 0.5); close(0.75 ** 3, 0.42, 0.005);
    has(fan!, "= 1350 rpm", "≈ 431 V", "≈ 0.42");

    const [battery, horns, loop, coax] = examples("E");
    close((0.25 * 24 + 2 * 0.5) * 1.2, 8.4, 0.001);
    has(battery!, "8.4 Ah");
    close(8 * 0.095, 0.76, 0.0001); close(2 * 60 * 0.76 * 0.021, 1.9); close(20.4 - 2 * 60 * 0.76 * 0.021, 18.5);
    has(horns!, "= 0.76 A", "≈ 1.9 V", "= 18.5 V");
    close((10.4 - 4) / 16 * 100, 40, 0.001); close(0.4 * 50, 20, 0); close(0.0104 * 250, 2.6, 0.0001); close(10.4 / 20 * 50, 26, 0.001);
    has(loop!, "= 40%", "= 20 °C", "= 2.6 V", "26 °C");
    close(15 - 7 - 30 * 0.2, 2, 0.001); close(2 - 7, -5, 0);
    has(coax!, "= 6 dB", "= 13 dB", "= 2 dBmV", "−5 dBmV");

    for (const [deg, mult, shrink] of [[10, 5.76, 9], [22.5, 2.61, 20], [30, 2, 27], [45, 1.41, 41]] as const) {
      close(1 / sin(deg), mult, 0.01);
      close((1 / sin(deg) - 1 / Math.tan(deg * Math.PI / 180)) * 100, shrink, 0.5);
    }
    // Values stated in the key facts and points.
    close(208 ** 2 / 240 ** 2 * 100, 75, 0.2); close(240 ** 2 / 208 ** 2 * 100, 133, 0.2); close(70.7 ** 2 / 100, 50, 0.1);
  });

  it("keeps the safety-critical steps", () => {
    const a = JSON.stringify(ELECTRICIAN_309A_NOTES.A);
    expect(a).toContain("Prove the tester on a known source, test the circuit, then prove the tester again");
    expect(a).toContain("PPE never replaces isolation");
    expect(JSON.stringify(ELECTRICIAN_309A_NOTES.D)).toContain("DC bus can hold a dangerous charge");
    expect(JSON.stringify(ELECTRICIAN_309A_NOTES.B)).toContain("must never connect a generator to the utility supply");
    expect(JSON.stringify(ELECTRICIAN_309A_NOTES.B)).toContain("Never open the secondary while the primary carries current");
  });

  it("shows every topic, example and drawing in the section panel", () => {
    for (const n of notes) {
      const html = renderToStaticMarkup(createElement(Electrician309AStudySupplement, { moduleCode: n.area as "A", questionCount: 12, onPractise: () => {} }));
      const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
      expect(new Set(ids).size).toBe(ids.length);
      for (const topic of n.topics) expect(html).toContain(`id="309a-notes-${topic.task}"`);
      expect(html.match(/section-notes-example/g)).toHaveLength(1 + n.moreExamples.length);
      expect(html.match(/<figure/g) ?? []).toHaveLength(n.topics.flatMap(t => t.drawings ?? []).length);
      expect(html).toContain(`Practise Section ${n.area} (12 questions)`);
      expect(html).toContain("This is an independent course.");
    }
  });
});

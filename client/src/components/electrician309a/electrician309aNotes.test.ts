import { describe, expect, it } from "vitest";
import { workedExampleSteps } from "@shared/courseSuite";
import { ELECTRICIAN_309A_MODULES } from "@shared/electrician309aBlueprint";
import { ELECTRICIAN_309A_NOTES } from "./electrician309aNotes";

const notes = Object.values(ELECTRICIAN_309A_NOTES);

describe("309A study notes", () => {
  it("covers every exam section with complete study notes", () => {
    expect(Object.keys(ELECTRICIAN_309A_NOTES)).toEqual(ELECTRICIAN_309A_MODULES.map(m => m.code));
    for (const n of notes) {
      expect(n.summary!.length).toBeGreaterThan(80);
      expect(n.objectives.length).toBeGreaterThanOrEqual(3);
      expect(n.keyFacts!.length).toBeGreaterThanOrEqual(5);
      expect(n.formulas!.length).toBeGreaterThanOrEqual(1);
      expect(n.topics!.length).toBeGreaterThanOrEqual(4);
      expect(n.mistakes!.length).toBeGreaterThanOrEqual(4);
      expect(n.table!.rows.every(row => row.length === n.table!.columns.length)).toBe(true);
      for (const point of n.topics!.flatMap(t => t.points)) expect(point.length).toBeLessThan(220);
      const { steps } = workedExampleSteps(n.workedExample);
      expect(steps.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("keeps the worked-example arithmetic right", () => {
    const close = (a: number, b: number, tol = 0.05) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol);
    close(75000 / (Math.sqrt(3) * 600), 72.2);
    close(75000 / (Math.sqrt(3) * 208), 208.2, 0.1);
    close(2 * 30 * 16 * 0.0052, 5.0, 0.02);
    close((2 * 30 * 16 * 0.0033) / 120 * 100, 2.6, 0.05);
    close((1800 - 1750) / 1800 * 100, 2.8, 0.05);
    close((0.25 * 24 + 2 * 0.5) * 1.2, 8.4, 0.001);
    close(Math.sqrt(6 ** 2 + 1.5 ** 2) + 1, 7.2, 0.05);
    for (const [deg, mult, shrink] of [[10, 5.76, 9], [22.5, 2.61, 20], [30, 2, 27], [45, 1.41, 41]] as const) {
      const r = (deg * Math.PI) / 180;
      close(1 / Math.sin(r), mult, 0.01);
      close((1 / Math.sin(r) - 1 / Math.tan(r)) * 100, shrink, 0.5);
    }
    const text = JSON.stringify(ELECTRICIAN_309A_NOTES);
    for (const value of ["72.2 A", "208 A", "4.2%", "2.6%", "1800 rpm", "2.8%", "35 A", "8.4 Ah", "1.5 m"]) expect(text).toContain(value);
  });

  it("keeps the safety-critical steps", () => {
    const a = JSON.stringify(ELECTRICIAN_309A_NOTES.A);
    expect(a).toContain("Prove the tester on a known source, test the circuit, then prove the tester again");
    expect(a).toContain("PPE never replaces isolation");
    expect(JSON.stringify(ELECTRICIAN_309A_NOTES.D)).toContain("DC bus can hold a dangerous charge");
    expect(JSON.stringify(ELECTRICIAN_309A_NOTES.B)).toContain("must never connect a generator to the utility supply");
  });
});

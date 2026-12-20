import { describe, expect, it } from "vitest";
import { workedExampleSteps } from "../shared/courseSuite";
import { wastewaterPaths } from "../shared/wastewaterPaths";
import { banks, curricula } from "./wastewaterCourses/banks";

const modules = Object.values(curricula).flatMap(({ core }) => core);

describe("Shared wastewater technical chapters", () => {
  it("renders the comparison tables and worked problems with ordered, separate steps", () => {
    for (const { lesson } of modules) {
      const { area, table, workedExample } = lesson;
      expect(table?.rows.length, area).toBeGreaterThanOrEqual(2);
      for (const row of table!.rows) expect(row, area).toHaveLength(table!.columns.length);
      const { problem, steps } = workedExampleSteps(workedExample);
      expect(problem, area).toBeTruthy();
      expect(steps.length, area).toBeGreaterThanOrEqual(3);
      steps.forEach((step, index) => {
        expect(step, area).toBeTruthy();
        expect(workedExample, area).toContain("Step " + (index + 1) + ": " + step);
      });
    }
  });

  it("keeps four distinct numeric options even when commas and trailing zeros differ", () => {
    for (const { practice, mock } of modules) {
      for (const [stem, key, a, b, c, , , expression] of [...practice, ...mock]) {
        if (!expression) continue;
        const choices = [key, a, b, c].map(option => {
          // Preserve the unit and direction, e.g. 600 lb increase vs 600 lb decrease.
          const match = /^(-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)(\s.*|%)?$/.exec(option);
          if (!match) throw new Error("Expected a numeric option for " + stem);
          const value = Number(match[1]!.replaceAll(",", ""));
          if (!Number.isFinite(value)) throw new Error("Invalid option for " + stem);
          return value + "|" + (match[2] ?? "").trim();
        });
        expect(new Set(choices).size, stem).toBe(4);
      }
    }
  });

  it("keeps each authored answer attached to its question after edition-specific shuffling", () => {
    for (const { key, stream } of wastewaterPaths) {
      const bank = banks[key]!;
      for (const pool of ["practice", "mock"] as const) {
        const actual = bank[pool].filter(q => q.area !== "1").map(q => [q.stem, q.options[q.key]]);
        const authored = curricula[stream].core.flatMap(m => m[pool].map(q => [q[0], q[1]]));
        expect(actual, key + "." + pool).toEqual(authored);
      }
    }
  });
});

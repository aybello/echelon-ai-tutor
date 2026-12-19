import { describe, expect, it } from "vitest";
import { usWastewaterCalculations } from "./usWastewaterCalculations";

// Solve separately from the displayed choices. Keep units on every answer to
// catch a rate written as a volume, or hours silently substituted for minutes.
const n = (value: number, decimals = 0) => value.toLocaleString("en-US", {
  minimumFractionDigits: decimals, maximumFractionDigits: decimals,
});
const treatment = {
  1: [
    n(720_000 / 1440) + " gpm",
    n(24 * 10 * 5 * 7.48) + " gal",
    n(150_000 / (1_200_000 / 24)) + " hr",
    n(100 * (1 - 45 / 180)) + "%",
    n(200 * 0.5 * 8.34) + " lb/day",
    n((2_770_000 - 2_410_000) / 360) + " gpm",
  ],
  2: [
    n(2 * 8.34 * (180 - 30)) + " lb/day",
    n(2_400_000 / (2 * 100 * 20)) + " gal/day/ft²",
    n(1.5 * 1440 / 12) + " gal/day",
    n(100 * 0.54 / 1.8) + "%",
    n(1_570_000 / (50 * 3.14)) + " gal/day/ft",
    n((600 * 120 + 400 * 45) / 1000) + " mg/L",
  ],
  3: [
    n(2 * 0.4 * 2500 * 8.34) + " lb",
    n((1.5 * 8.34 * 120) / (0.5 * 8.34 * 2000), 2) + " per day",
    n(3000 * 8.34 * (2 + 1) / 5000, 1) + " lb/day/ft²",
    n(1668 * 1e6 / 8.34 / 8000) + " gal/day",
    n(0.6 * 200_000 / (4_800_000 / 1440)) + " min",
    n(24 * 8 * 0.05, 1) + " lb",
  ],
  4: [
    n(36_000 / (2250 + 150)) + " days",
    n(100 * 2001.6 / (4 * 20 * 8.34)) + "%",
    n(4.57 * 15 * 2 * 8.34) + " lb/day",
    n(20_000 * 8.34 * 0.03 * 0.9 / 0.18) + " lb/day",
    n((7 * 3 + 5 * 2 - 4 * 5) * 1e6 / 24) + " gal",
    n(4800 / (3 * 8.34 * (170 - 10)), 2) + " kWh/lb",
  ],
};
const collection = {
  1: [
    n((106.4 - 104) / 400 * 100, 1) + "%",
    n(8 * 6 * 2 * 7.48, 2) + " gal",
    n(350 * 60 * 1.5) + " gal",
    n(600 / 240, 1) + " ft/s",
    n(250 * 1440 / 1e6, 2) + " MGD",
    n(1980 / 5280 * 100, 1) + "%",
  ],
  2: [
    n(3.14 * (12 / 24) ** 2 * 4, 2) + " ft³/s",
    n((1800 + 90 * 6) / 6) + " gpm",
    n(30 * 2.31, 1) + " ft",
    n(3.14 * (6 / 24) ** 2 * 400 * 7.48) + " gal",
    n(210_000 - 400 * 360) + " gal",
    n(900 / 60 + 900 / (240 - 60)) + " min",
  ],
  3: [
    n(38 + 4 + 6 * 2500 / 1000) + " ft",
    n(990 * 60 / (3960 * 0.75)) + " hp",
    n((960_000 - 600_000) / 12) + " gal/day/mile",
    n(15_000 / (1050 - 850)) + " min",
    n(20 * 2.31 + 215, 1) + " ft",
    n(72_000 / (600 * 15) * 0.5) + " hr",
  ],
  4: [
    n(650 + 550 - 1080) + " gpm",
    n(1320 * 90 * 0.746 / (3960 * 30) * 100, 1) + "%",
    n((60_000 - 20 * 1200) / (1200 - 750)) + " min",
    n(543_080 / (27_154 * 100 * 1.2) * 100) + "%",
    "$" + n((520 - 410) * 1.8 * 30 * 0.15, 2),
    n(50 * (640 / 800) ** 3, 1) + " hp",
  ],
};

describe("US wastewater practice calculations", () => {
  const streams = ["wastewater-treatment", "wastewater-collection"] as const;
  const grades = [1, 2, 3, 4] as const;
  for (const stream of streams) {
    for (const grade of grades) {
      it(`solves every ${stream} class ${grade} exercise with units`, () => {
        const { questions, topics } = usWastewaterCalculations(stream, grade);
        const solved = (stream === "wastewater-treatment" ? treatment : collection)[grade];
        expect(questions).toHaveLength(6);
        expect(new Set(topics).size).toBe(questions.length);
        expect(new Set(questions.map(q => q.correct)).size).toBe(4);
        expect(questions.map(q => q.choices[q.correct])).toEqual(solved);
        for (const [i, q] of questions.entries()) {
          expect(new Set(q.choices).size).toBe(4);
          expect(q.explanation).toContain("=");
          expect(q.explanation).toContain(solved[i].replace(" per day", ""));
        }
      });
    }
  }

  it("keeps each prompt distinct across the eight sets", () => {
    const prompts = streams.flatMap(stream => grades.flatMap(grade =>
      usWastewaterCalculations(stream, grade).questions.map(q => q.prompt)));
    expect(new Set(prompts).size).toBe(48);
  });
});

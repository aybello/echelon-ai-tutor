import { globSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { usBasin } from "./usBasin";

const setup =
  "A rectangular tank is 20 ft long and 10 ft wide. Its walls are 8 ft high and the water depth is 6 ft.";
function example(rate: string, unit: string) {
  return `${setup} Flow is ${rate}. What is the detention time in ${unit}?`;
}

describe("rectangular US detention time", () => {
  it("uses the water level rather than the wall and computes the key independently", () => {
    const prompt = example("1,200 gpm", "minutes");
    expect(usBasin(prompt, "7.48 min")).toEqual({
      length: 20,
      width: 10,
      depth: 6,
      flow: "1,200 gpm",
      volume: "1,200 ft³",
      time: "7.48 min",
      calculation: "20 × 10 × 6 = 1,200 ft³\n1,200 × 7.48 ÷ 1,200",
    });
    expect(usBasin(prompt, "9.97 min")).toBeNull();
    expect(usBasin(prompt, "7.49 min")).toBeNull();
    expect(usBasin(prompt, "448.8 sec")).toBeNull();
    expect(usBasin(prompt, "7.48 gal")).toBeNull();
    expect(usBasin(prompt, "7.48 min plus losses")).toBeNull();
  });

  it("derives working depth only from explicit freeboard and a known height", () => {
    const prompt = example("2 cfs", "minutes").replace(
      "and the water depth is 6 ft",
      "with 2 ft of freeboard"
    );
    expect(usBasin(prompt, "10 min")).toMatchObject({
      depth: 6,
      flow: "2 ft³/s",
      calculation: "20 × 10 × (8 − 2) = 1,200 ft³\n1,200 ÷ 2 ÷ 60",
    });
    expect(
      usBasin(
        prompt.replace("2 ft of freeboard", "8 ft of freeboard"),
        "10 min"
      )
    ).toBeNull();
    expect(
      usBasin(prompt.replace("2 ft of freeboard", "2 ft of sludge"), "10 min")
    ).toBeNull();
  });

  it.each([
    ["2 cubic feet per second", "seconds", "600 sec", "600 s"],
    ["1,200 gpm", "seconds", "448.8 seconds", "448.8 s"],
    ["8,976 gal/hr", "minutes", "60 min", "60 min"],
    ["4,488 gpd", "days", "2.00 days", "2.00 days"],
    ["8,976 gal/day", "hours", "24 hr", "24 hr"],
    ["0.12 MGD", "hours", "1.80 hours", "1.80 hr"],
  ])("normalizes %s into %s", (rate, units, answer, expected) => {
    expect(usBasin(example(rate, units), answer)?.time).toBe(expected);
  });

  it("checks precision before displaying an answer and never rounds an intermediate time", () => {
    const prompt =
      example("0.12 MGD", "hours") + " Round to two decimal places.";
    expect(usBasin(prompt, "1.80 hr")?.calculation).toContain(
      "1,200 × 7.48 ÷ (0.12 × 1,000,000) × 24"
    );
    for (const answer of ["1.79 hr", "1.8 hr", "1.800 hr"])
      expect(usBasin(prompt, answer)).toBeNull();
    expect(usBasin(example("128 cfs", "seconds"), "9.38 s")).not.toBeNull();
    expect(usBasin(example("128 cfs", "seconds"), "9.37 s")).toBeNull();
  });

  it("declines conflicting, malformed or insufficient inputs even if the key looks plausible", () => {
    const prompt = example("1,200 gpm", "minutes");
    for (const change of [
      ["rectangular", "circular"],
      ["20 ft", "20 m"],
      ["10 ft", "-10 ft"],
      ["10 ft", "0 ft"],
      ["8 ft high", "5 ft high"],
      ["water depth", "total depth"],
      ["6 ft", "6 ft and 4 ft deep"],
      ["20 ft long", "20 ft long and 20 ft long"],
      ["1,200 gpm", "1200 L/min"],
      ["1,200 gpm", "1,200 gpm or 1,200 gpm"],
      ["1,200 gpm", "1,200 gpm per tank"],
      ["1,200 gpm", "0 gpm"],
      ["1,200 gpm", "12,00 gpm"],
      ["1,200 gpm", ".1200 gpm"],
      ["detention time", "effective contact time"],
      ["?", "? Assume one basin is offline."],
      ["?", "? Use 7.50 gal per cubic foot."],
      ["Flow is", "Use 7.50 gal per cubic foot. Flow is"],
    ]) {
      expect(
        usBasin(prompt.replace(change[0], change[1]), "7.48 min"),
        change.join(" → ")
      ).toBeNull();
    }
    expect(
      usBasin(prompt.replace(" and the water depth is 6 ft", ""), "9.97 min")
    ).toBeNull();
  });

  it("checks real banks without shipping them or accepting a distractor", () => {
    type Row = {
      question: string;
      options: string[];
      correctIndex: number;
      correctAnswer: string;
      isCalc: string;
      itemId: string;
    };
    const matched = new Set<string>();
    let count = 0;
    for (const path of globSync("content/us-banks/*/questions/bank*.json")) {
      const rows: Row[] = JSON.parse(readFileSync(path, "utf8"));
      for (const row of rows) {
        if (
          !/rectangular/i.test(row.question) ||
          !/detention time/i.test(row.question)
        )
          continue;
        for (const [i, option] of row.options.entries()) {
          const result = usBasin(row.question, option);
          if (!result) continue;
          expect(i, row.itemId).toBe(row.correctIndex);
          expect(option, row.itemId).toBe(row.correctAnswer);
          expect(row.isCalc, row.itemId).toBe("yes");
          matched.add(path);
          count++;
        }
      }
    }
    expect(count).toBeGreaterThanOrEqual(89);
    expect(matched.size).toBeGreaterThanOrEqual(51);
  });
});

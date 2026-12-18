import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { practiceVisual } from "./practiceVisual";

type Item = {
  question: string;
  isCalc: "yes" | "no";
  correctIndex: number;
  options: string[];
};
const rows: Item[] = ["water", "wastewater"].flatMap(key =>
  JSON.parse(readFileSync(`content/oit/questions/oit-${key}-500.json`, "utf8"))
);
const demo = {
  question:
    "A rectangular contact chamber is 20 m long, 5 m wide, and 3 m deep. The flow rate is 2,160 m³/day. What is the theoretical detention time in minutes?",
  isCalc: true,
  options: ["300 minutes", "200 minutes"],
};

describe("optional visual explanations", () => {
  it("agrees with each eligible stored answer, ignoring unrelated topics and distractors", () => {
    const matches: Record<string, number> = {};
    for (const row of rows) {
      const visual = practiceVisual(row, row.correctIndex);
      if (!visual) continue;
      matches[visual.title] = (matches[visual.title] ?? 0) + 1;
      row.options.forEach((_, index) => {
        if (index !== row.correctIndex)
          expect(practiceVisual(row, index)).toBeNull();
      });
    }
    expect(matches).toEqual({
      "Detention time": 24,
      "Flow velocity": 14,
      "Pipe volume": 16,
      "Removal efficiency": 16,
      "Daily chemical mass": 16,
      "Wet well fill time": 8,
      "Filter loading rate": 8,
    });
  });
  it("keeps flow and time in compatible units, with no invented dimensions", () => {
    expect(practiceVisual(demo, 1)).toMatchObject({
      model: {
        volume: "300 m³",
        dimensions: { depth: 3, length: 20, width: 5, unit: "m" },
      },
      answer: "200 minutes",
    });
    expect(practiceVisual(demo, 0)).toBeNull();
    expect(practiceVisual(demo, 2)).toBeNull();
    for (const change of [
      { isCalc: false },
      { options: ["200 h"] },
      { question: demo.question.replace("3 m", "0 m") },
      { question: demo.question.replace("3 m", "4 m") },
      { question: demo.question.replace("day", "hour") },
      { question: demo.question + " Assume one basin is offline." },
      { question: "Unrelated calculation." },
    ]) {
      expect(
        practiceVisual({ ...demo, options: ["200 minutes"], ...change }, 0)
      ).toBeNull();
    }
  });
});

import { expect, it } from "vitest";
import { answerMasks, texasAnswers, texasReserved, toggleTexasAnswer } from "../shared/texasPractice";
import { texasWaterItems } from "./texasWaterItems";
import { texasWastewaterItems } from "./texasWastewaterItems";
import { currentTexasResponse } from "./texasMixedMock";
import { mockSpecification } from "./mockExamSession";

it("maps every nonempty checkbox subset to one stable answer and permits clearing it", () => {
  const options = ["one", "two", "three", "four"];
  for (let mask = 0; mask < 16; mask++) {
    let selected: number | null = null;
    const ids = [3, 1, 0, 2].filter(i => mask & (1 << i));
    for (const id of ids) selected = toggleTexasAnswer(selected, id);
    if (selected !== null) {
      expect(answerMasks[selected]).toBe(mask);
      expect(texasAnswers(options)[selected]).toBe(ids.sort().map(i => options[i]).join(" • "));
    } else expect(mask).toBe(0);
    for (const id of ids) selected = toggleTexasAnswer(selected, id);
    expect(selected).toBeNull();
  }
});

it("validates each Texas item only on the intended form and rejects changed options", () => {
  const ids = new Set<number>(), stems = new Set<string>();
  for (const [key, questions] of Object.entries({ ...texasWaterItems, ...texasWastewaterItems })) {
    expect(questions).toHaveLength(6);
    for (const q of questions) {
      ids.add(q.id);
      stems.add(q.question);
      expect(texasReserved(key, q.id)).toBe(true);
      expect(q.options).toEqual(texasAnswers(q.options.slice(0, 4)));
      expect(q.correctIndex).toBeGreaterThanOrEqual(4);
      expect(q.correctIndex).toBeLessThan(14);
      const row = { ...q, questionNum: q.id };
      expect(currentTexasResponse(key, row)).toBe(true);
      expect(currentTexasResponse(key, { ...row, options: row.options.slice().reverse() })).toBe(false);
      expect(currentTexasResponse(key.startsWith("tx-wastewater") ? "tx-water-a" : "tx-wastewater-d", row)).toBe(false);
    }
  }
  expect(ids.size).toBe(90);
  expect(stems.size).toBe(90);
  expect(() => mockSpecification("tx-water-a", "IL", undefined, "TX-MIX")).toThrow();
  expect(() => mockSpecification("il-wastewater-treatment", undefined, undefined, "TX-MIX")).toThrow();
});

it("presents four choices to the tutor while retaining the complete selected and correct sets", async () => {
  const { buildTutorSystemPrompt } = await import("./_core/aiTutorPolicy");
  const row = texasWastewaterItems["tx-wastewater-d"][0];
  const options = texasAnswers(["First option", "Second option", "Third option", "Fourth option"]);
  const prompt = buildTutorSystemPrompt({ courseName: "Texas wastewater", examFamily: "us-state",
    question: { ...row, options, correctIndex: 6, questionNum: row.id, steps: null, tip: null }, selectedIndex: 4, patternMode: false, recentPerformance: [] });
  expect(prompt).toContain("First option • Second option");
  expect(prompt).toContain("Second option • Third option");
  expect(prompt).not.toContain("Third option • Fourth option");
  expect(prompt).toContain("Select all that apply");
});

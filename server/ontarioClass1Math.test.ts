import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WASTEWATER_MOCK_AREAS as areas } from "../shared/ontarioWastewaterMock";
import { reviewedClass1MathArea } from "./ontarioClass1Math";

const bank = "class1-wastewater";
type Row = Parameters<typeof reviewedClass1MathArea>[1];
type Content = Pick<Row, "question" | "options" | "correctIndex">;
const expansion: (Omit<Row, "id" | "isCalc"> & { questionNum: number; isCalc: string })[] =
  JSON.parse(readFileSync("content/exam-bank-expansion/class1-ww/additions.json", "utf8"));
const corrections: { bankKey: string; questionNum: number; set: Partial<Content> }[] =
  JSON.parse(readFileSync("content/ontario-wastewater-review-2026-12/corrections.json", "utf8"));

function approved(id: number, revised = false): Row {
  const row = expansion.find(q => q.questionNum === id)!;
  const change = revised ? corrections.find(q => q.bankKey === bank && q.questionNum === id)?.set : undefined;
  return { ...row, ...change, id, isCalc: row.isCalc === "yes", reviewStatus: "approved" };
}

describe("Ontario Class I expansion calculation areas", () => {
  it("maps only the reviewed questions and requires each amended calculation in its revised form", () => {
    const process = [2291, 2292, 2293, 2294, 2295, 2296, 2299, 2300, 2341, 2342, 2345, 2346, 2350,
      2391, 2392, 2395, 2396, 2399, 2400, 2444, 2445, 2449, 2450];
    const lab = [2344, 2349, 2443];
    const ids = (area: string) => expansion.map(q => q.questionNum)
      .filter(id => reviewedClass1MathArea(bank, approved(id, true)) === area);
    expect(ids(areas.process)).toEqual(process);
    expect(ids(areas.laboratory)).toEqual(lab);
    for (const id of [2344, 2392, 2396, 2400, 2445]) {
      expect(reviewedClass1MathArea(bank, approved(id))).toBeNull();
    }
  });

  it("rejects other banks, legacy IDs, unapproved rows and any mismatch in the content tuple", () => {
    const q = approved(2443);
    expect(reviewedClass1MathArea("class2-wastewater", q)).toBeNull();
    for (const change of [
      { id: 113 }, { id: 2349 }, { isCalc: false }, { isCalc: undefined },
      { reviewStatus: "unreviewed" }, { reviewStatus: null }, { reviewStatus: "rejected" },
      { question: q.question + " " }, { options: [...q.options].reverse() },
      { correctIndex: (q.correctIndex + 1) % 4 }, { module: "Laboratory Analysis" }, { blueprintObjective: null },
    ]) expect(reviewedClass1MathArea(bank, { ...q, ...change })).toBeNull();
  });
});

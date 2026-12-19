import { expect, it } from "vitest";
import { usWastewaterMock } from "../shared/usWastewaterMock";
import { wastewaterTopicDraw } from "./usWastewaterPracticeDraw";

const treatment = ["Equipment Operation & Maintenance", "Treatment Process", "Laboratory Analysis", "Safety & Admin"];
const collection = ["Equipment Operation & Maintenance", "Collection System O&M & Restoration",
  "Lift Station Operation and Maintenance", "Collection System Monitoring & Evaluation", "Safety & Regulations"];
const counts = {
  wastewater: [[39,38,10,13], [37,40,10,13], [30,40,15,15], [28,42,15,15]],
  "water-coll": [[27,27,18,14,14], [25,25,18,16,16], [23,24,18,18,17], [23,23,16,20,18]],
};
const sample = (modules: string[]) => [...modules, "Unmapped"].flatMap((module, i) =>
  Array.from({ length: 50 }, (_, n) => ({ id: i * 50 + n + 1, module })));

for (const code of ["AZ", "AK"]) {
  for (const key of ["wastewater", "water-coll"] as const) {
    const modules = key === "wastewater" ? treatment : collection;
    counts[key].forEach((expected, i) => {
      const course = `wpi-class${i + 1}-${key}`;
      it(`draws exactly the 2025 topic counts for ${code} ${course}`, () => {
        const picked = wastewaterTopicDraw(course, code, sample(modules), 100)!.selected!;
        expect(new Set(picked.map(item => item.id)).size).toBe(100);
        expect(modules.map(label => picked.filter(q => q.module === label).length)).toEqual(expected);
      });
    });
  }
}

it("reports shortages instead of counting unrelated items against a topic", () => {
  const result = wastewaterTopicDraw("wpi-class2-water-coll", "AK", sample(collection.slice(1)), 100);
  expect(result).toEqual({ selected: null, missing: ["Equipment"] });
});
it("does not infer a regional profile for another course, country or state", () => {
  expect(usWastewaterMock("wpi-class1-water-coll")).toBeUndefined();
  expect(usWastewaterMock("wpi-class1-wastewater", "TX")).toBeUndefined();
  expect(usWastewaterMock("wpi-class2-water", "AZ")).toBeUndefined();
  expect(usWastewaterMock("tx-wastewater-d", "AK")).toBeUndefined();
  expect(usWastewaterMock("unknown", "AZ")).toBeUndefined();
});

const historicalCounts = {
  wastewater: [[50,30,10,10], [45,30,15,10], [45,30,15,10], [35,35,20,10]],
  "water-coll": [[28,20,18,18,16], [23,23,15,15,24], [25,25,15,15,20], [25,25,15,15,20]],
};
for (const [state, biological, sewer] of [
  ["GA", [1, 3, 4], [1]],
  ["OR", [1, 2, 3, 4], [1, 2, 3, 4]],
  ["VA", [1, 2, 3, 4], []],
  ["MS", [1, 2, 3, 4], []],
  ["SC", [1, 4], [1, 2, 3, 4]],
  ["NV", [2, 3, 4], [1, 2, 3, 4]],
] as const) {
  for (const key of ["wastewater", "water-coll"] as const) {
    const modules = key === "wastewater" ? treatment : collection;
    const allowed = new Set<number>(key === "wastewater" ? biological : sewer);
    const reference = state === "GA" || state === "NV" ? historicalCounts : counts;
    reference[key].forEach((expected, i) => {
      const course = `wpi-class${i + 1}-${key}`;
      it(`validates the regional practice mix for ${state} ${course}`, () => {
        const result = wastewaterTopicDraw(course, state, sample(modules), 100);
        if (!allowed.has(i + 1)) {
          expect(result).toBeUndefined();
          return;
        }
        const chosen = result!.selected!;
        expect(new Set(chosen.map(q => q.id)).size).toBe(100);
        expect(modules.map(m => chosen.filter(q => q.module === m).length)).toEqual(expected);
      });
    });
  }
}

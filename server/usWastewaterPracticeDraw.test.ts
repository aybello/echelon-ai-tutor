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

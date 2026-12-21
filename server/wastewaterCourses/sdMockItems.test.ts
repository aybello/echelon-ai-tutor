import { expect, it } from "vitest";
import { calculate } from "../nyGrade/arithmetic";
import { banks, curricula } from "./banks";
import { sdExtra, sdPond } from "./sdMockItems";

const normalize = (value: string) => value.normalize("NFKC").toLowerCase()
  .replace(/(?<=\d),(?=\d{3}\b)/g, "").replace(/[’']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

const sources = { pond: sdPond, ...sdExtra };

it("keeps every South Dakota reserve distinct from other reserves and course practice", () => {
  const seen = new Set(Object.values(banks).flatMap(bank =>
    [...bank.practice, ...bank.mock].map(row => normalize(row.stem))));
  for (const groups of Object.values(sources)) {
    for (const [stem, key, a, b, c] of Object.values(groups).flat()) {
      expect(seen.has(normalize(stem)), stem).toBe(false);
      seen.add(normalize(stem));
      expect(new Set([key, a, b, c].map(normalize)).size, stem).toBe(4);
    }
  }
});

it("has alternatives in every pond area and a mix of levels in all 20 standard chapters", () => {
  expect(Object.keys(sdPond).sort()).toEqual(["biology", "hydraulics", "monitoring", "operations", "structures"]);
  for (const group of Object.values(sdPond)) expect(group.length).toBeGreaterThanOrEqual(13);
  for (const stream of ["treatment", "collection"] as const) {
    expect(Object.keys(sdExtra[stream]).sort()).toEqual(curricula[stream].core.map(mod => mod.lesson.area).sort());
    for (const group of Object.values(sdExtra[stream])) {
      expect(group.map(item => item[6]).sort()).toEqual(expect.arrayContaining(["e", "m", "h"]));
    }
  }
});

it.each([["pond", 11], ["treatment", 17], ["collection", 10]] as const)(
  "recalculates each %s answer before rounding at the displayed precision", (name, minimum) => {
    let count = 0;
    for (const [stem, key, , , , , , expression] of Object.values(sources[name]).flat()) {
      if (expression === undefined) continue;
      const match = /^(\d+)(?:\.(\d+))?(?=\s|%|$)/.exec(key.replaceAll(",", ""));
      if (!match) throw new Error("Missing numeric key for " + stem);
      const decimals = match[2] ?? "";
      expect(calculate(expression, decimals.length), stem).toBe(BigInt(match[1] + decimals));
      count++;
    }
    expect(count).toBeGreaterThanOrEqual(minimum);
  });
